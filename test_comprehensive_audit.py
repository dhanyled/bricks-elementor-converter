import json
import unittest
import converter
from app import app

class TestComprehensiveAudit(unittest.TestCase):
    def setUp(self):
        self.client = app.test_client()

    def test_ssrf_protection_localhost(self):
        """Ensure SSRF attempt to localhost is blocked"""
        res = self.client.post('/api/convert', json={
            'type': 'url',
            'input': 'http://127.0.0.1:3000',
            'outputFormat': 'bricks'
        })
        self.assertIn(res.status_code, [400, 403])
        self.assertIn('error', res.get_json())

    def test_ssrf_protection_metadata(self):
        """Ensure SSRF attempt to cloud metadata IP is blocked"""
        res = self.client.post('/api/fetch-url', json={
            'url': 'http://169.254.169.254/latest/meta-data/'
        })
        self.assertIn(res.status_code, [400, 403])
        self.assertIn('error', res.get_json())

    def test_bricks_input_to_elementor_output(self):
        """Ensure inputting Bricks JSON and asking for Elementor output works without crash"""
        bricks_json = {
            "type": "bricks",
            "version": "2.0",
            "nodes": [
                {
                    "id": "brxe-test1",
                    "name": "heading",
                    "parent": 0,
                    "children": [],
                    "settings": {"text": "Hello Bricks"}
                }
            ]
        }
        res = self.client.post('/api/convert', json={
            'type': 'json',
            'input': json.dumps(bricks_json),
            'outputFormat': 'elementor'
        })
        self.assertEqual(res.status_code, 200)
        data = res.get_json()
        self.assertIn('elementor', data)
        self.assertIsInstance(data['elementor'], list)
        self.assertTrue(len(data['elementor']) > 0)
        # Verify text was preserved
        elem_str = json.dumps(data['elementor'])
        self.assertIn("Hello Bricks", elem_str)

    def test_elementor_json_styles_preserved_in_bricks(self):
        """Ensure background_color, text_color, font_size are mapped from Elementor JSON to Bricks JSON"""
        elem_json = [{
            "elType": "widget",
            "widgetType": "heading",
            "settings": {
                "title": "Styled Heading",
                "background_color": "#ff0000",
                "text_color": "#00ff00",
                "font_size": {"size": 24, "unit": "px"}
            }
        }]
        res = converter.parse_elementor_to_bricks(elem_json)
        nodes = res.get('nodes', [])
        heading_node = next((n for n in nodes if n['name'] == 'heading'), None)
        self.assertIsNotNone(heading_node)
        settings = heading_node.get('settings', {})
        self.assertEqual(settings.get('text'), "Styled Heading")
        self.assertEqual(settings.get('background', {}).get('color', {}).get('hex'), "#ff0000")
        self.assertEqual(settings.get('typography', {}).get('color', {}).get('hex'), "#00ff00")
        self.assertEqual(settings.get('typography', {}).get('fontSize'), "24px")

if __name__ == '__main__':
    unittest.main()
