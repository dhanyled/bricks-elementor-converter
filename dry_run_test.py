import json 
from app import app 
client = app.test_client() 
mock_elementor = [{ "id": "sec1", "elType": "section", "elements": [{ "id": "col1", "elType": "column", "elements": [{ "id": "wid1", "elType": "widget", "widgetType": "heading", "settings": { "title": "Halo Dunia" }, "elements": [] }] }] }] 
payload = {"type": "json", "input": json.dumps(mock_elementor), "outputFormat": "bricks"} 
response = client.post('/api/convert', json=payload) 
print("STATUS CODE:", response.status_code) 
print("RESPONSE DATA:", json.dumps(response.get_json(), indent=2)) 
