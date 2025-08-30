from flask import Flask, render_template, request, jsonify
import pandas as pd
import json
from datetime import datetime
import os
import requests
from werkzeug.utils import secure_filename
from collections import Counter
import openpyxl  # For Excel support

app = Flask(__name__)
app.config['UPLOAD_FOLDER'] = 'uploads'
app.config['MAX_CONTENT_LENGTH'] = 16 * 1024 * 1024  # 16MB max file size

# Ensure upload directory exists
os.makedirs(app.config['UPLOAD_FOLDER'], exist_ok=True)

# Gemini API configuration
GEMINI_API_KEY = "AIzaSyD3NCLMy1tPVMcAY3t0NKyPZgH9GqbAtVg"
GEMINI_API_URL = "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent"

# Global variable to store current dataset
current_data = None

def load_default_data():
    """Load default sample data"""
    return pd.DataFrame([
        {
            'Incident Number': 1,
            'Date': '07-01-2020',
            'Incident Title': 'Suspicious IP Communication',
            'IOC Type': 'IP, URL',
            'IOC Value': '45.67.89.123, http://evilupdate.com',
            'Reason for Closing': 'Known malicious IP in TI feed',
            'Classification': 'True Positive',
            'Closed By': 'Admin'
        },
        {
            'Incident Number': 2,
            'Date': '08-01-2020',
            'Incident Title': 'Internal Port Scan Detected',
            'IOC Type': 'IP',
            'IOC Value': '10.0.2.15',
            'Reason for Closing': 'Internal vulnerability scanner',
            'Classification': 'False Positive',
            'Closed By': 'SOC Analyst'
        },
        {
            'Incident Number': 3,
            'Date': '09-01-2020',
            'Incident Title': 'Phishing Email Click',
            'IOC Type': 'Domain',
            'IOC Value': 'phishing-site.com',
            'Reason for Closing': 'User clicked phishing link, blocked by proxy',
            'Classification': 'True Positive',
            'Closed By': 'Security Lead'
        },
        {
            'Incident Number': 4,
            'Date': '10-01-2020',
            'Incident Title': 'Malware Hash Detected',
            'IOC Type': 'Hash',
            'IOC Value': 'a1b2c3d4e5f6g7h8',
            'Reason for Closing': 'Hash already whitelisted test file',
            'Classification': 'False Positive',
            'Closed By': 'SOC Analyst'
        },
        {
            'Incident Number': 5,
            'Date': '11-01-2020',
            'Incident Title': 'Brute Force Attempt',
            'IOC Type': 'IP',
            'IOC Value': '103.120.45.77',
            'Reason for Closing': 'Multiple failed logins, confirmed malicious',
            'Classification': 'True Positive',
            'Closed By': 'Security Lead'
        },
        {
            'Incident Number': 6,
            'Date': '12-01-2020',
            'Incident Title': 'Login from New Country',
            'IOC Type': 'IP',
            'IOC Value': '192.168.56.22',
            'Reason for Closing': 'User traveling abroad (HR confirmation)',
            'Classification': 'False Positive',
            'Closed By': 'Admin'
        },
        {
            'Incident Number': 7,
            'Date': '13-01-2020',
            'Incident Title': 'Suspicious File Download',
            'IOC Type': 'URL',
            'IOC Value': 'http://evilupdate.com',
            'Reason for Closing': 'File contained trojan detected by AV',
            'Classification': 'True Positive',
            'Closed By': 'SOC Analyst'
        },
        {
            'Incident Number': 8,
            'Date': '14-01-2020',
            'Incident Title': 'Privilege Escalation Attempt',
            'IOC Type': 'User',
            'IOC Value': 'svc_admin',
            'Reason for Closing': 'Exploited by red team in simulation',
            'Classification': 'True Positive',
            'Closed By': 'Security Lead'
        }
    ])

@app.route('/')
def index():
    global current_data
    if current_data is None:
        current_data = load_default_data()
    return render_template('index.html')

@app.route('/upload', methods=['POST'])
def upload_file():
    global current_data
    
    if 'file' not in request.files:
        return jsonify({'error': 'No file selected'})
    
    file = request.files['file']
    if file.filename == '':
        return jsonify({'error': 'No file selected'})
    
    if file:
        try:
            filename = secure_filename(file.filename)
            filepath = os.path.join(app.config['UPLOAD_FOLDER'], filename)
            file.save(filepath)

            # Detect file type
            if filename.lower().endswith('.csv'):
                current_data = pd.read_csv(filepath)
            elif filename.lower().endswith(('.xlsx', '.xls')):
                current_data = pd.read_excel(filepath, engine='openpyxl')
            else:
                return jsonify({'error': 'Please upload a CSV or Excel file'})

            # Ensure required columns exist
            required_columns = [
                'Incident Number', 'Date', 'Incident Title',
                'IOC Type', 'IOC Value', 'Reason for Closing', 'Classification'
            ]
            for col in required_columns:
                if col not in current_data.columns:
                    current_data[col] = 'N/A'
            
            if 'Closed By' not in current_data.columns:
                current_data['Closed By'] = 'Unknown'
            
            return jsonify({'success': 'File uploaded successfully', 'rows': len(current_data)})
        except Exception as e:
            return jsonify({'error': f'Error processing file: {str(e)}'})
    
    return jsonify({'error': 'Please upload a valid file'})


def get_top_incidents(data):
    """Get top 5 most occurring incidents"""
    if data.empty:
        return {}
    
    # Count incidents by title
    incident_counts = data['Incident Title'].value_counts().head(5).to_dict()
    
    top_incidents = {}
    for incident, count in incident_counts.items():
        top_incidents[incident] = {
            'count': count,
            'percentage': round((count / len(data)) * 100, 1)
        }
    
    return top_incidents

@app.route('/search', methods=['POST'])
def search():
    global current_data
    
    if current_data is None:
        return jsonify({'error': 'No data available'})
    
    data = request.get_json()
    search_term = data.get('search_term', '').lower()
    start_date = data.get('start_date', '')
    end_date = data.get('end_date', '')
    
    # Filter data based on search criteria
    filtered_data = current_data.copy()
    
    # Filter by incident title (case insensitive)
    if search_term:
        filtered_data = filtered_data[
            filtered_data['Incident Title'].str.lower().str.contains(search_term, na=False)
        ]
    
    # Convert dates and filter by date range
    if start_date or end_date:
        try:
            # Convert date column to datetime
            filtered_data['Date_parsed'] = pd.to_datetime(filtered_data['Date'], format='%d-%m-%Y', errors='coerce')
            
            if start_date:
                start_dt = datetime.strptime(start_date, '%Y-%m-%d')
                filtered_data = filtered_data[filtered_data['Date_parsed'] >= start_dt]
            
            if end_date:
                end_dt = datetime.strptime(end_date, '%Y-%m-%d')
                filtered_data = filtered_data[filtered_data['Date_parsed'] <= end_dt]
                
            filtered_data = filtered_data.drop('Date_parsed', axis=1)
        except Exception as e:
            pass  # Continue without date filtering if there's an error
    
    # Prepare response data
    response_data = {
        'incidents': filtered_data.to_dict('records'),
        'timeline_data': prepare_timeline_data(filtered_data),
        'classification_stats': get_classification_stats(filtered_data),
        'ioc_type_stats': get_ioc_type_stats(filtered_data),
        'top_incidents': get_top_incidents(filtered_data)
    }
    
    return jsonify(response_data)

def prepare_timeline_data(data):
    """Prepare data for timeline chart"""
    if data.empty:
        return []
    
    try:
        # Convert dates and count incidents per date
        data_copy = data.copy()
        data_copy['Date_parsed'] = pd.to_datetime(data_copy['Date'], format='%d-%m-%Y', errors='coerce')
        data_copy = data_copy.dropna(subset=['Date_parsed'])
        
        # Group by date and count incidents
        date_counts = data_copy.groupby(data_copy['Date_parsed'].dt.date).size().reset_index()
        date_counts.columns = ['date', 'count']
        
        timeline_data = []
        for _, row in date_counts.iterrows():
            incidents_on_date = data_copy[data_copy['Date_parsed'].dt.date == row['date']]
            incident_titles = incidents_on_date['Incident Title'].tolist()
            
            timeline_data.append({
                'date': row['date'].strftime('%Y-%m-%d'),
                'count': int(row['count']),
                'incidents': incident_titles
            })
        
        return sorted(timeline_data, key=lambda x: x['date'])
    except:
        return []

def get_classification_stats(data):
    """Get classification statistics"""
    if data.empty:
        return {}
    
    classification_counts = data['Classification'].value_counts().to_dict()
    total = len(data)
    
    stats = {}
    for classification, count in classification_counts.items():
        percentage = (count / total) * 100
        stats[classification] = {
            'count': count,
            'percentage': round(percentage, 1)
        }
    
    return stats

def get_ioc_type_stats(data):
    """Get IOC Type statistics for pie chart"""
    if data.empty:
        return {}
    
    # Handle IOC types that might contain multiple values separated by commas
    all_ioc_types = []
    for ioc_type in data['IOC Type'].dropna():
        # Split by comma and clean up
        types = [t.strip() for t in str(ioc_type).split(',')]
        all_ioc_types.extend(types)
    
    ioc_counts = Counter(all_ioc_types)
    total = sum(ioc_counts.values())
    
    stats = {}
    for ioc_type, count in ioc_counts.items():
        percentage = (count / total) * 100
        stats[ioc_type] = {
            'count': count,
            'percentage': round(percentage, 1)
        }
    
    return stats

def convert_timestamps_to_string(obj):
    """Convert pandas Timestamps to strings in nested data structures"""
    if isinstance(obj, pd.Timestamp):
        return obj.strftime('%Y-%m-%d') if pd.notna(obj) else 'N/A'
    elif isinstance(obj, dict):
        return {key: convert_timestamps_to_string(value) for key, value in obj.items()}
    elif isinstance(obj, list):
        return [convert_timestamps_to_string(item) for item in obj]
    elif pd.isna(obj):
        return 'N/A'
    else:
        return obj

@app.route('/analyze', methods=['POST'])
def analyze_with_gemini():
    global current_data
    
    if current_data is None or current_data.empty:
        return jsonify({'error': 'No data available for analysis'})
    
    try:
        # Convert data to ensure JSON serialization
        data_for_analysis = current_data.copy()
        
        # Convert any datetime columns to strings
        for col in data_for_analysis.columns:
            if data_for_analysis[col].dtype == 'datetime64[ns]':
                data_for_analysis[col] = data_for_analysis[col].dt.strftime('%Y-%m-%d').fillna('N/A')
        
        # Prepare data summary for Gemini
        recent_incidents = data_for_analysis.tail(5).to_dict('records')
        recent_incidents = convert_timestamps_to_string(recent_incidents)
        
        summary_data = {
            'total_incidents': len(current_data),
            'classification_breakdown': get_classification_stats(current_data),
            'ioc_type_breakdown': get_ioc_type_stats(current_data),
            'recent_incidents': recent_incidents
        }
        
        # Create prompt for Gemini
        prompt = f"""
        Analyze the following cybersecurity incident data and provide insights:
        
        Total Incidents: {summary_data['total_incidents']}
        
        Classification Breakdown:
        {json.dumps(summary_data['classification_breakdown'], indent=2)}
        
        IOC Type Breakdown:
        {json.dumps(summary_data['ioc_type_breakdown'], indent=2)}
        
        Recent Incidents Sample:
        {json.dumps(summary_data['recent_incidents'], indent=2)}
        
        Please provide:
        write only 10-15 line with good summary
        1. Key security trends and patterns
        2. Risk assessment based on the data
        3. Recommendations for improving security posture
        4. Analysis of false positive rates
        5. Priority areas for security team focus
        
        Keep the analysis professional and actionable.
        """
        
        # Call Gemini API
        headers = {
            'Content-Type': 'application/json',
        }
        
        payload = {
            'contents': [{
                'parts': [{
                    'text': prompt
                }]
            }],
            'generationConfig': {
                'temperature': 0.7,
                'topK': 40,
                'topP': 0.95,
                'maxOutputTokens': 1024,
            }
        }
        
        response = requests.post(
            f"{GEMINI_API_URL}?key={GEMINI_API_KEY}",
            headers=headers,
            json=payload,
            timeout=30
        )
        
        if response.status_code == 200:
            result = response.json()
            if 'candidates' in result and len(result['candidates']) > 0:
                analysis = result['candidates'][0]['content']['parts'][0]['text']
                return jsonify({'analysis': analysis})
            else:
                return jsonify({'error': 'No analysis generated'})
        else:
            return jsonify({'error': f'API request failed: {response.status_code}'})
            
    except Exception as e:
        return jsonify({'error': f'Analysis failed: {str(e)}'})

if __name__ == '__main__':
    app.run(debug=True)