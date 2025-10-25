class MarketOIAnalysis {
    constructor() {
        this.data = {};
        this.dates = ['14040726', '14040727', '14040728', '14040729', '14040730'];
        this.chart = null;
    }

    async init() {
        try {
            await this.loadAllData();
            this.calculateMarketOI();
            this.renderChart();
            this.updateStats();
        } catch (error) {
            console.error('خطا در اجرای برنامه:', error);
        }
    }

    async loadAllData() {
        for (const date of this.dates) {
            try {
                const response = await fetch(`processed_data_${date}.json`);
                if (!response.ok) {
                    throw new Error(`HTTP error! status: ${response.status}`);
                }
                const jsonData = await response.json();
                this.data[date] = jsonData;
                console.log(`✅ ${date}: ${jsonData.length} نماد بارگذاری شد`);
            } catch (error) {
                console.error(`❌ خطا در بارگذاری ${date}:`, error);
            }
        }
    }

    calculateMarketOI() {
        this.marketOI = {};
        
        for (const date of this.dates) {
            if (!this.data[date]) continue;
            
            let totalBuyOI = 0;
            let totalSellOI = 0;
            let totalWeight = 0;
            let validSymbols = 0;
            
            // فیلتر با شرط 60% حجم ماهانه
            const filteredData = this.data[date].filter(item => {
                const threshold = 0.6 * item.monthly_volume;
                return item.volume_7days >= threshold;
            });
            
            filteredData.forEach(item => {
                const weight = item.volume_7days;
                
                // محاسبه OI خرید
                let buyOI = 0;
                if (item.buy_ratio < 1) {
                    buyOI = (1 - item.buy_ratio) * 100;
                } else {
                    buyOI = -(item.buy_ratio - 1) * 100;
                }
                
                // محاسبه OI فروش
                let sellOI = 0;
                if (item.sell_ratio > 1) {
                    sellOI = (item.sell_ratio - 1) * 100;
                } else {
                    sellOI = -(1 - item.sell_ratio) * 100;
                }
                
                totalBuyOI += buyOI * weight;
                totalSellOI += sellOI * weight;
                totalWeight += weight;
                validSymbols++;
            });
            
            // میانگین وزنی
            if (totalWeight > 0) {
                this.marketOI[date] = {
                    buyOI: totalBuyOI / totalWeight,
                    sellOI: totalSellOI / totalWeight,
                    netOI: (totalBuyOI + totalSellOI) / totalWeight,
                    symbolCount: validSymbols,
                    totalSymbols: this.data[date].length,
                    filteredSymbols: filteredData.length,
                    totalVolume: totalWeight
                };
            }
        }
    }

    renderChart() {
        const canvas = document.getElementById('oiChart');
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        
        const labels = this.dates.map(d => this.formatDate(d));
        const buyData = this.dates.map(d => this.marketOI[d]?.buyOI || 0);
        const sellData = this.dates.map(d => this.marketOI[d]?.sellOI || 0);
        const netData = this.dates.map(d => this.marketOI[d]?.netOI || 0);
        
        // محاسبه moving average
        const trendData = this.calculateMovingAverage(netData, 2);
        
        this.chart = new Chart(ctx, {
            type: 'bar',
            data: {
                labels: labels,
                datasets: [
                    {
                        label: 'OI خرید',
                        data: buyData,
                        backgroundColor: 'rgba(34, 197, 94, 0.7)',
                        borderColor: 'rgba(34, 197, 94, 1)',
                        borderWidth: 2,
                        borderRadius: 8,
                        barThickness: 40
                    },
                    {
                        label: 'OI فروش',
                        data: sellData,
                        backgroundColor: 'rgba(239, 68, 68, 0.7)',
                        borderColor: 'rgba(239, 68, 68, 1)',
                        borderWidth: 2,
                        borderRadius: 8,
                        barThickness: 40
                    },
                    {
                        label: 'خالص OI',
                        data: netData,
                        type: 'line',
                        borderColor: 'rgba(251, 191, 36, 1)',
                        backgroundColor: 'rgba(251, 191, 36, 0.1)',
                        borderWidth: 3,
                        pointRadius: 6,
                        pointBackgroundColor: 'rgba(251, 191, 36, 1)',
                        tension: 0.2
                    },
                    {
                        label: 'خط روند',
                        data: trendData,
                        type: 'line',
                        borderColor: 'rgba(156, 163, 175, 0.8)',
                        borderWidth: 2,
                        borderDash: [5, 5],
                        pointRadius: 0,
                        tension: 0.3,
                        fill: false
                    }
                ]
            },
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: true,
                        position: 'top',
                        labels: {
                            font: { size: 14 },
                            padding: 15,
                            usePointStyle: true
                        }
                    },
                    tooltip: {
                        backgroundColor: 'rgba(0,0,0,0.8)',
                        padding: 12,
                        displayColors: true,
                        callbacks: {
                            afterLabel: function(context) {
                                const date = this.dates[context.dataIndex];
                                const data = this.marketOI[date];
                                if (data) {
                                    return `تعداد نماد: ${data.filteredSymbols} از ${data.totalSymbols}`;
                                }
                            }.bind(this)
                        }
                    }
                },
                scales: {
                    x: {
                        grid: { color: 'rgba(107, 114, 128, 0.1)' },
                        ticks: { 
                            font: { size: 12 },
                            color: '#6B7280'
                        }
                    },
                    y: {
                        grid: { color: 'rgba(107, 114, 128, 0.1)' },
                        ticks: { 
                            font: { size: 12 },
                            color: '#6B7280'
                        }
                    }
                }
            }
        });
    }

    calculateMovingAverage(data, period) {
        const result = [];
        for (let i = 0; i < data.length; i++) {
            if (i < period - 1) {
                result.push(null);
            } else {
                let sum = 0;
                for (let j = 0; j < period; j++) {
                    sum += data[i - j];
                }
                result.push(sum / period);
            }
        }
        return result;
    }

    updateStats() {
        const lastDate = this.dates[this.dates.length - 1];
        const firstDate = this.dates[0];
        const lastOI = this.marketOI[lastDate];
        const firstOI = this.marketOI[firstDate];
        
        if (lastOI && firstOI) {
            // آمار OI خرید
            document.getElementById('buyOI').textContent = lastOI.buyOI.toFixed(2);
            const buyChange = ((lastOI.buyOI - firstOI.buyOI) / Math.abs(firstOI.buyOI) * 100);
            document.getElementById('buy