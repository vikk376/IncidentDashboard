function generateColors(count) {
    const colors = [
        'rgba(102, 126, 234, 0.8)', 'rgba(118, 75, 162, 0.8)', 'rgba(240, 147, 251, 0.8)', 'rgba(245, 87, 108, 0.8)',
        'rgba(79, 172, 254, 0.8)', 'rgba(0, 242, 254, 0.8)', 'rgba(67, 233, 123, 0.8)', 'rgba(56, 249, 215, 0.8)',
        'rgba(255, 236, 210, 0.8)', 'rgba(252, 182, 159, 0.8)', 'rgba(168, 237, 234, 0.8)', 'rgba(254, 214, 227, 0.8)',
        'rgba(255, 216, 155, 0.8)', 'rgba(25, 84, 123, 0.8)', 'rgba(102, 125, 182, 0.8)', 'rgba(0, 130, 200, 0.8)'
    ];
    
    const result = [];
    for (let i = 0; i < count; i++) {
        result.push(colors[i % colors.length]);
    }
    return result;
}// Global variables
let timelineChart = null;
let pieChart = null;
let topIncidentsChart = null;
let classificationPieChart = null;
let currentData = [];
let allIncidents = [];
let showingAllIncidents = false;
// Initialize the application
document.addEventListener('DOMContentLoaded', function() {
    initializeEventListeners();
    performSearch(); // Load default data
});

function initializeEventListeners() {
    // Search functionality
    document.getElementById('searchBtn').addEventListener('click', performSearch);
    document.getElementById('searchInput').addEventListener('keypress', function(e) {
        if (e.key === 'Enter') performSearch();
    });

    // File upload
    document.getElementById('uploadBtn').addEventListener('click', function() {
        document.getElementById('fileInput').click();
    });
    
    document.getElementById('fileInput').addEventListener('change', handleFileUpload);

    // AI Analysis
    document.getElementById('analyzeBtn').addEventListener('click', performAIAnalysis);

    // Show all incidents button
    document.getElementById('showAllBtn').addEventListener('click', toggleShowAllIncidents);

    // Notification close
    document.getElementById('closeNotification').addEventListener('click', hideNotification);
}

function performSearch() {
    const searchTerm = document.getElementById('searchInput').value;
    const startDate = document.getElementById('startDate').value;
    const endDate = document.getElementById('endDate').value;

    showLoading(true);

    const searchData = {
        search_term: searchTerm,
        start_date: startDate,
        end_date: endDate
    };

    fetch('/search', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        },
        body: JSON.stringify(searchData)
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showNotification(data.error, 'error');
        } else {
            currentData = data.incidents;
            allIncidents = data.incidents;
            showingAllIncidents = false;
            updateTimelineChart(data.timeline_data);
            updateClassificationPieChart(data.classification_stats);
            updateIOCPieChart(data.ioc_type_stats);
            updateTopIncidentsChart(data.top_incidents);
            updateIncidentsTable(data.incidents);
            showNotification(`Found ${data.incidents.length} incidents`, 'success');
        }
    })
    .catch(error => {
        console.error('Search error:', error);
        showNotification('Search failed. Please try again.', 'error');
    })
    .finally(() => {
        showLoading(false);
    });
}

function handleFileUpload() {
    const fileInput = document.getElementById('fileInput');
    const file = fileInput.files[0];
    
    if (!file) return;

    const fileName = file.name.toLowerCase();
    const validExtensions = ['.csv', '.xlsx', '.xls'];
    const isValidFile = validExtensions.some(ext => fileName.endsWith(ext));

    if (!isValidFile) {
        showNotification('Please select a CSV or Excel file (.csv, .xlsx, .xls)', 'error');
        return;
    }

    showLoading(true);

    const formData = new FormData();
    formData.append('file', file);

    fetch('/upload', {
        method: 'POST',
        body: formData
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            showNotification(data.error, 'error');
        } else {
            showNotification(data.success + ` (${data.rows} rows loaded)`, 'success');
            // Show column information if available
            if (data.columns) {
                console.log('Detected columns:', data.columns);
            }
            // Refresh the search to show new data
            performSearch();
        }
    })
    .catch(error => {
        console.error('Upload error:', error);
        showNotification('File upload failed. Please try again.', 'error');
    })
    .finally(() => {
        showLoading(false);
        fileInput.value = ''; // Reset file input
    });
}

function updateTimelineChart(timelineData) {
    const ctx = document.getElementById('timelineChart').getContext('2d');
    
    if (timelineChart) {
        timelineChart.destroy();
    }

    if (!timelineData || timelineData.length === 0) {
        // Show empty chart message
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#666';
        ctx.fillText('No data available', ctx.canvas.width / 2, ctx.canvas.height / 2);
        return;
    }

    const dates = timelineData.map(item => item.date);
    const counts = timelineData.map(item => item.count);

    timelineChart = new Chart(ctx, {
        type: 'line',
        data: {
            labels: dates,
            datasets: [{
                label: 'Incidents',
                data: counts,
                borderColor: 'rgba(102, 126, 234, 1)',
                backgroundColor: 'rgba(102, 126, 234, 0.1)',
                borderWidth: 3,
                pointBackgroundColor: 'rgba(102, 126, 234, 1)',
                pointBorderColor: '#fff',
                pointBorderWidth: 2,
                pointRadius: 6,
                pointHoverRadius: 8,
                fill: true,
                tension: 0.4
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    mode: 'index',
                    intersect: false,
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: 'rgba(102, 126, 234, 1)',
                    borderWidth: 1,
                    callbacks: {
                        afterBody: function(tooltipItems) {
                            const index = tooltipItems[0].dataIndex;
                            const incidents = timelineData[index].incidents;
                            return incidents.length > 0 ? '\nIncidents:\n' + incidents.join('\n') : '';
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    },
                    ticks: {
                        maxRotation: 45
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)'
                    },
                    ticks: {
                        stepSize: 1
                    }
                }
            },
            interaction: {
                intersect: false,
                mode: 'index'
            }
        }
    });

    // Add click event for showing incident details
    ctx.canvas.addEventListener('click', function(event) {
        const points = timelineChart.getElementsAtEventForMode(event, 'nearest', { intersect: true }, true);
        if (points.length > 0) {
            const index = points[0].index;
            const incidents = timelineData[index].incidents;
            if (incidents.length > 0) {
                showIncidentPopup(incidents, timelineData[index].date);
            }
        }
    });
}

function updateIOCPieChart(iocStats) {
    const ctx = document.getElementById('iocPieChart').getContext('2d');
    
    if (pieChart) {
        pieChart.destroy();
    }

    if (!iocStats || Object.keys(iocStats).length === 0) {
        // Show empty chart message
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#666';
        ctx.fillText('No IOC data available', ctx.canvas.width / 2, ctx.canvas.height / 2);
        return;
    }

    const labels = Object.keys(iocStats);
    const data = labels.map(label => iocStats[label].count);
    const colors = generateColors(labels.length);

    pieChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderColor: '#fff',
                borderWidth: 2,
                hoverBorderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 15,
                        usePointStyle: true
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    callbacks: {
                        label: function(context) {
                            const label = context.label;
                            const value = context.parsed;
                            const percentage = iocStats[label].percentage;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            }
        }
    });
}

function updateTopIncidentsChart(topIncidentsData) {
    const ctx = document.getElementById('topIncidentsChart').getContext('2d');
    
    if (topIncidentsChart) {
        topIncidentsChart.destroy();
    }

    if (!topIncidentsData || Object.keys(topIncidentsData).length === 0) {
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#666';
        ctx.fillText('No incident data available', ctx.canvas.width / 2, ctx.canvas.height / 2);
        return;
    }

    const labels = Object.keys(topIncidentsData);
    const data = labels.map(label => topIncidentsData[label].count);
    
    // Gradient colors for the bar chart
    const gradientColors = [
        '#667eea',
        '#764ba2', 
        '#f093fb',
        '#4facfe',
        '#43e97b'
    ];

    topIncidentsChart = new Chart(ctx, {
        type: 'bar',
        data: {
            labels: labels.map(label => label.length > 20 ? label.substring(0, 20) + '...' : label),
            datasets: [{
                label: 'Occurrences',
                data: data,
                backgroundColor: gradientColors.slice(0, data.length),
                borderColor: gradientColors.slice(0, data.length).map(color => color + 'CC'),
                borderWidth: 2,
                borderRadius: 10,
                borderSkipped: false,
                hoverBackgroundColor: gradientColors.slice(0, data.length).map(color => color + 'FF'),
                hoverBorderWidth: 3
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: false
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#fff',
                    borderWidth: 1,
                    callbacks: {
                        title: function(tooltipItems) {
                            const index = tooltipItems[0].dataIndex;
                            return labels[index];
                        },
                        label: function(context) {
                            const label = labels[context.dataIndex];
                            const count = topIncidentsData[label].count;
                            const percentage = topIncidentsData[label].percentage;
                            return `Count: ${count} (${percentage}%)`;
                        }
                    }
                }
            },
            scales: {
                x: {
                    grid: {
                        color: 'rgba(0, 0, 0, 0.05)',
                        display: false
                    },
                    ticks: {
                        maxRotation: 45,
                        font: {
                            size: 11,
                            weight: 'bold'
                        },
                        color: '#555'
                    }
                },
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(0, 0, 0, 0.1)'
                    },
                    ticks: {
                        stepSize: 1,
                        font: {
                            size: 11,
                            weight: 'bold'
                        },
                        color: '#555'
                    }
                }
            },
            animation: {
                duration: 1000,
                easing: 'easeOutBounce'
            }
        }
    });
}

function updateClassificationPieChart(stats) {
    const ctx = document.getElementById('classificationPieChart').getContext('2d');
    
    if (classificationPieChart) {
        classificationPieChart.destroy();
    }

    if (!stats || Object.keys(stats).length === 0) {
        ctx.font = '16px Arial';
        ctx.textAlign = 'center';
        ctx.fillStyle = '#666';
        ctx.fillText('No classification data available', ctx.canvas.width / 2, ctx.canvas.height / 2);
        return;
    }

    const labels = Object.keys(stats);
    const data = labels.map(label => stats[label].count);
    
    // Custom colors for different classifications
    const classificationColors = {
        'True Positive': '#dc3545',
        'False Positive': '#ffc107', 
        'True Negative': '#28a745',
        'False Negative': '#fd7e14'
    };
    
    const colors = labels.map(label => classificationColors[label] || '#6c757d');

    classificationPieChart = new Chart(ctx, {
        type: 'doughnut',
        data: {
            labels: labels,
            datasets: [{
                data: data,
                backgroundColor: colors,
                borderColor: '#fff',
                borderWidth: 3,
                hoverBorderWidth: 4,
                hoverOffset: 10
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            cutout: '40%',
            plugins: {
                legend: {
                    position: 'bottom',
                    labels: {
                        padding: 20,
                        usePointStyle: true,
                        pointStyle: 'circle',
                        font: {
                            size: 12,
                            weight: 'bold'
                        }
                    }
                },
                tooltip: {
                    backgroundColor: 'rgba(0, 0, 0, 0.8)',
                    titleColor: '#fff',
                    bodyColor: '#fff',
                    borderColor: '#fff',
                    borderWidth: 1,
                    callbacks: {
                        label: function(context) {
                            const label = context.label;
                            const value = context.parsed;
                            const percentage = stats[label].percentage;
                            return `${label}: ${value} (${percentage}%)`;
                        }
                    }
                }
            },
            animation: {
                animateRotate: true,
                animateScale: true,
                duration: 1000
            }
        }
    });
}

function updateIncidentsTable(incidents) {
    const tbody = document.querySelector('#incidentsTable tbody');
    const showAllBtn = document.getElementById('showAllBtn');
    const tableInfo = document.getElementById('tableInfo');
    
    tbody.innerHTML = '';

    if (!incidents || incidents.length === 0) {
        tbody.innerHTML = '<tr><td colspan="8" style="text-align: center; padding: 20px;">No incidents found</td></tr>';
        showAllBtn.style.display = 'none';
        tableInfo.innerHTML = '';
        return;
    }

    // Determine how many incidents to show
    const maxInitialShow = 20;
    const incidentsToShow = showingAllIncidents ? incidents : incidents.slice(0, maxInitialShow);

    incidentsToShow.forEach(incident => {
        const row = document.createElement('tr');
        const classificationClass = incident.Classification ? 
            incident.Classification.toLowerCase().replace(/\s+/g, '-') : '';
        
        row.innerHTML = `
            <td>${incident.Date || 'N/A'}</td>
            <td>${incident['Incident Number'] || 'N/A'}</td>
            <td>${incident['Incident Title'] || 'N/A'}</td>
            <td>${incident['IOC Type'] || 'N/A'}</td>
            <td style="max-width: 200px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${incident['IOC Value'] || 'N/A'}">${incident['IOC Value'] || 'N/A'}</td>
            <td style="max-width: 250px; overflow: hidden; text-overflow: ellipsis; white-space: nowrap;" title="${incident['Reason for Closing'] || 'N/A'}">${incident['Reason for Closing'] || 'N/A'}</td>
            <td><span class="classification-badge ${classificationClass}">${incident.Classification || 'N/A'}</span></td>
            <td>${incident['Closed By'] || 'N/A'}</td>
        `;
        
        tbody.appendChild(row);
    });

    // Show/hide the "Show All" button and info
    if (incidents.length > maxInitialShow) {
        if (!showingAllIncidents) {
            showAllBtn.style.display = 'block';
            showAllBtn.textContent = 'Show All Details';
            tableInfo.innerHTML = `Showing ${maxInitialShow} of ${incidents.length} incidents`;
        } else {
            showAllBtn.textContent = 'Show Less';
            tableInfo.innerHTML = `Showing all ${incidents.length} incidents`;
        }
    } else {
        showAllBtn.style.display = 'none';
        tableInfo.innerHTML = '';
    }
}

function toggleShowAllIncidents() {
    showingAllIncidents = !showingAllIncidents;
    updateIncidentsTable(allIncidents);
}

function performAIAnalysis() {
    if (!currentData || currentData.length === 0) {
        showNotification('No data available for analysis. Please search or upload data first.', 'error');
        return;
    }

    showLoading(true);
    document.getElementById('aiAnalysis').innerHTML = 'Analyzing data with AI... Please wait.';

    fetch('/analyze', {
        method: 'POST',
        headers: {
            'Content-Type': 'application/json',
        }
    })
    .then(response => response.json())
    .then(data => {
        if (data.error) {
            let errorMessage = data.error;
            // Handle specific JSON serialization error
            if (errorMessage.includes('JSON serializable') || errorMessage.includes('Timestamp')) {
                errorMessage = 'Data processing error. Please try refreshing your data or uploading a new file.';
            }
            document.getElementById('aiAnalysis').innerHTML = `❌ Error: ${errorMessage}`;
            showNotification(errorMessage, 'error');
        } else {
            document.getElementById('aiAnalysis').innerHTML = data.analysis;
            showNotification('AI analysis completed successfully!', 'success');
        }
    })
    .catch(error => {
        console.error('Analysis error:', error);
        document.getElementById('aiAnalysis').innerHTML = '❌ Analysis failed. Please try again or refresh your data.';
        showNotification('AI analysis failed. Please try again.', 'error');
    })
    .finally(() => {
        showLoading(false);
    });
}

function showIncidentPopup(incidents, date) {
    const popup = document.createElement('div');
    popup.style.cssText = `
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%);
        background: white;
        padding: 20px;
        border-radius: 10px;
        box-shadow: 0 10px 30px rgba(0,0,0,0.3);
        z-index: 10000;
        max-width: 400px;
        max-height: 80vh;
        overflow-y: auto;
    `;
    
    popup.innerHTML = `
        <h3>Incidents on ${date}</h3>
        <ul style="list-style-type: none; padding: 0;">
            ${incidents.map(incident => `<li style="margin: 10px 0; padding: 10px; background: #f8f9fa; border-radius: 5px;">${incident}</li>`).join('')}
        </ul>
        <button onclick="this.parentElement.remove(); document.getElementById('overlay').remove();" 
                style="margin-top: 15px; padding: 8px 16px; background: #667eea; color: white; border: none; border-radius: 5px; cursor: pointer;">Close</button>
    `;
    
    // Create overlay
    const overlay = document.createElement('div');
    overlay.id = 'overlay';
    overlay.style.cssText = `
        position: fixed;
        top: 0;
        left: 0;
        width: 100%;
        height: 100%;
        background: rgba(0,0,0,0.5);
        z-index: 9999;
    `;
    overlay.onclick = function() {
        popup.remove();
        overlay.remove();
    };
    
    document.body.appendChild(overlay);
    document.body.appendChild(popup);
}

function generateColors(count) {
    const colors = [
        '#667eea', '#764ba2', '#f093fb', '#f5576c',
        '#4facfe', '#00f2fe', '#43e97b', '#38f9d7',
        '#ffecd2', '#fcb69f', '#a8edea', '#fed6e3',
        '#ffd89b', '#19547b', '#667db6', '#0082c8'
    ];
    
    const result = [];
    for (let i = 0; i < count; i++) {
        result.push(colors[i % colors.length]);
    }
    return result;
}

function showLoading(show) {
    const spinner = document.getElementById('loadingSpinner');
    spinner.style.display = show ? 'flex' : 'none';
}

function showNotification(message, type = 'success') {
    const notification = document.getElementById('notification');
    const notificationText = document.getElementById('notificationText');
    
    notificationText.textContent = message;
    notification.className = `notification ${type}`;
    notification.style.display = 'flex';
    
    // Auto-hide after 5 seconds
    setTimeout(() => {
        hideNotification();
    }, 5000);
}

function hideNotification() {
    document.getElementById('notification').style.display = 'none';
}