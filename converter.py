"""
Elementor <-> Bricks Conversion Engine
Author: @leddhany (https://github.com/dhanyled)
Version: 2.1.0
"""
import json
import re
import uuid
import random
import string
from bs4 import BeautifulSoup
from typing import Dict, List, Any, Optional, Tuple

def generate_bricks_id():
    """Generate Bricks-format ID: brxe-randomstring"""
    rand_str = ''.join(random.choices(string.ascii_lowercase + string.digits, k=8))
    return f"brxe-{rand_str}"

def generate_elementor_id():
    """Generate Elementor-format ID: e + timestamp"""
    return "e" + str(uuid.uuid4()).replace('-', '')[:14]

def parse_color(color_str: Optional[str]) -> Optional[str]:
    """Convert rgb/rgba strings to hex"""
    if not color_str:
        return None
    
    # rgba(r, g, b, a) format
    rgba_match = re.match(r'rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)', color_str)
    if rgba_match:
        r, g, b, a = rgba_match.groups()
        alpha = float(a)
        if alpha == 0:
            return None
        r, g, b = int(r), int(g), int(b)
        a_hex = hex(int(min(255, alpha * 255)))[2:].zfill(2)
        return f"#{r:02x}{g:02x}{b:02x}{a_hex}"
    
    # rgb(r, g, b) format
    rgb_match = re.match(r'rgb\((\d+),\s*(\d+),\s*(\d+)\)', color_str)
    if rgb_match:
        r, g, b = rgb_match.groups()
        r, g, b = int(r), int(g), int(b)
        return f"#{r:02x}{g:02x}{b:02x}"
    
    return color_str

def get_spacing_object(top: Any, right: Any, bottom: Any, left: Any) -> Optional[Dict]:
    """Convert CSS spacing to object, filtering 0/0px values"""
    spacing = {}
    def fmt(val):
        if val is None:
            return None
        s = str(val).strip()
        if not s or s == '0' or s == '0px':
            return None
        return s

    t, r, b, l = fmt(top), fmt(right), fmt(bottom), fmt(left)
    if t: spacing['top'] = t
    if r: spacing['right'] = r
    if b: spacing['bottom'] = b
    if l: spacing['left'] = l
    return spacing if spacing else None

def get_computed_style(soup_element, property_name: str) -> str:
    """Extract inline style property or return default"""
    style_attr = soup_element.get('style', '')
    if not style_attr:
        return ''
    
    # Parse inline styles
    for style_part in style_attr.split(';'):
        if ':' in style_part:
            prop, value = style_part.split(':', 1)
            if prop.strip().lower() == property_name.lower():
                return value.strip()
    return ''

ELEMENTOR_TO_BRICKS_MAP = {
    "section": "section",
    "column": "container",
    "container": "container",
    "heading": "heading",
    "text-editor": "text-basic",
    "button": "button",
    "image": "image",
    "icon-list": "list",
    "divider": "divider"
}

BRICKS_TO_ELEMENTOR_MAP = {
    "section": "section",
    "container": "column",
    "heading": "heading",
    "text-basic": "text-editor",
    "button": "button",
    "image": "image",
    "icon": "icon",
    "divider": "divider"
}

def determine_element_type(tag: str, computed_display: str = 'block') -> str:
    """Determine Bricks element type from HTML tag"""
    if tag in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
        return 'heading'
    elif tag in ['p', 'span', 'strong', 'b']:
        return 'text-basic'
    elif tag == 'img':
        return 'image'
    elif tag == 'a':
        return 'button'
    elif tag in ['svg', 'i']:
        return 'icon'
    elif tag == 'section':
        return 'section'
    elif tag == 'hr':
        return 'divider'
    elif computed_display in ['flex', 'grid']:
        return 'container'
    else:
        return 'block'

# =====================================================================
# 1. PARSER JSON ELEMENTOR -> JSON BRICKS
# =====================================================================
def parse_elementor_to_bricks(elementor_data: Any, remove_dom_bloat: bool = True) -> Dict[str, Any]:
    """
    Directly walks the Elementor JSON structure (list or dict) 
    and converts it into Bricks JSON format nodes.
    """
    if not elementor_data:
        return {"nodes": [], "type": "bricks", "version": "2.0"}
        
    if isinstance(elementor_data, str):
        try:
            elementor_data = json.loads(elementor_data)
        except Exception:
            return {"nodes": [], "type": "bricks", "version": "2.0"}

    data_list = elementor_data if isinstance(elementor_data, list) else [elementor_data]
    flat_nodes = []

    def traverse_node(node_data: Dict[str, Any], parent_id: Any = 0) -> Optional[str]:
        if not isinstance(node_data, dict):
            return None

        el_type = node_data.get('elType', '')
        widget_type = node_data.get('widgetType', '')
        settings = node_data.get('settings', {}) or {}
        
        # Penentuan tipe elemen Bricks berdasarkan skema peta Elementor
        bricks_name = 'div'
        if el_type == 'section':
            bricks_name = 'section'
        elif el_type == 'column':
            bricks_name = 'container'
        elif el_type == 'widget':
            bricks_name = ELEMENTOR_TO_BRICKS_MAP.get(widget_type, 'text-basic')

        bricks_settings = {}
        
        # Ekstraksi konten esensial
        if bricks_name == 'heading' and 'title' in settings:
            bricks_settings['text'] = settings['title']
            if 'header_size' in settings:
                bricks_settings['tag'] = settings['header_size']
        elif bricks_name == 'text-basic' and 'editor' in settings:
            bricks_settings['text'] = settings['editor']
        elif bricks_name == 'button':
            if 'text' in settings:
                bricks_settings['text'] = settings['text']
            if 'link' in settings and isinstance(settings['link'], dict):
                bricks_settings['link'] = {'url': settings['link'].get('url', '')}
        elif bricks_name == 'image' and 'image' in settings and isinstance(settings['image'], dict):
            bricks_settings['image'] = {'url': settings['image'].get('url', '')}

        # Ekstraksi styling
        if 'background_color' in settings:
            bg_hex = parse_color(settings['background_color'])
            if bg_hex:
                bricks_settings['background'] = {'color': {'hex': bg_hex}}

        typography = {}
        if 'text_color' in settings:
            t_hex = parse_color(settings['text_color'])
            if t_hex:
                typography['color'] = {'hex': t_hex}
        if 'font_size' in settings:
            fs = settings['font_size']
            if isinstance(fs, dict):
                size = fs.get('size')
                unit = fs.get('unit', 'px')
                if size is not None:
                    typography['fontSize'] = f"{size}{unit}"
            elif isinstance(fs, (str, int, float)):
                typography['fontSize'] = str(fs)
        if 'font_weight' in settings:
            typography['fontWeight'] = str(settings['font_weight'])
        if 'text_align' in settings:
            typography['textAlign'] = str(settings['text_align'])

        if typography:
            bricks_settings['typography'] = typography

        if 'padding' in settings and isinstance(settings['padding'], dict):
            p = settings['padding']
            pad_obj = get_spacing_object(p.get('top'), p.get('right'), p.get('bottom'), p.get('left'))
            if pad_obj:
                bricks_settings['padding'] = pad_obj

        if 'margin' in settings and isinstance(settings['margin'], dict):
            m = settings['margin']
            mar_obj = get_spacing_object(m.get('top'), m.get('right'), m.get('bottom'), m.get('left'))
            if mar_obj:
                bricks_settings['margin'] = mar_obj

        current_id = generate_bricks_id()
        
        node_obj = {
            'id': current_id,
            'name': bricks_name,
            'parent': parent_id,
            'children': [],
            'settings': bricks_settings
        }
        
        flat_nodes.append(node_obj)

        # Iterasi anak elemen secara rekursif
        child_elements = node_data.get('elements', []) or []
        for child in child_elements:
            child_id = traverse_node(child, current_id)
            if child_id:
                node_obj['children'].append(child_id)

        return current_id

    # Lakukan rekursi dari elemen root
    for item in data_list:
        traverse_node(item, parent_id=0)

    # Tambahkan root section jika flat_nodes belum dibungkus section teratas
    has_root_section = any(n['name'] == 'section' and n['parent'] == 0 for n in flat_nodes)
    if not has_root_section and flat_nodes:
        root_id = generate_bricks_id()
        root_section = {
            'id': root_id,
            'name': 'section',
            'parent': 0,
            'children': [n['id'] for n in flat_nodes if n['parent'] == 0],
            'settings': {}
        }
        for n in flat_nodes:
            if n['parent'] == 0:
                n['parent'] = root_id
        flat_nodes.insert(0, root_section)

    return {
        'type': 'bricks',
        'version': '2.0',
        'nodes': flat_nodes
    }

# =====================================================================
# 2. PARSER JSON BRICKS -> JSON ELEMENTOR
# =====================================================================
def parse_bricks_to_elementor(bricks_data: Any, remove_dom_bloat: bool = True) -> List[Dict[str, Any]]:
    """Directly converts Bricks JSON nodes to Elementor JSON structure"""
    if not bricks_data:
        return []

    if isinstance(bricks_data, str):
        try:
            bricks_data = json.loads(bricks_data)
        except Exception:
            return []

    nodes = bricks_data.get('nodes', []) if isinstance(bricks_data, dict) else (bricks_data if isinstance(bricks_data, list) else [])
    if not nodes:
        return []

    nodes_by_id = {n.get('id'): n for n in nodes if isinstance(n, dict) and 'id' in n}

    def convert_node(node: Dict[str, Any]) -> Dict[str, Any]:
        name = node.get('name', 'div')
        settings = node.get('settings', {}) or {}
        elem_settings = {}

        # Transfer content settings
        if name == 'heading':
            if 'text' in settings:
                elem_settings['title'] = settings['text']
            if 'tag' in settings:
                elem_settings['header_size'] = settings['tag']
        elif name == 'text-basic':
            if 'text' in settings:
                elem_settings['editor'] = settings['text']
        elif name == 'button':
            if 'text' in settings:
                elem_settings['text'] = settings['text']
            if 'link' in settings and isinstance(settings['link'], dict):
                elem_settings['link'] = {'url': settings['link'].get('url', '')}
        elif name == 'image':
            if 'image' in settings and isinstance(settings['image'], dict):
                elem_settings['image'] = {'url': settings['image'].get('url', '')}

        # Transfer style settings
        if 'background' in settings and isinstance(settings['background'], dict):
            bg = settings['background']
            if 'color' in bg and isinstance(bg['color'], dict) and 'hex' in bg['color']:
                elem_settings['background_color'] = bg['color']['hex']

        if 'typography' in settings and isinstance(settings['typography'], dict):
            topo = settings['typography']
            if 'color' in topo and isinstance(topo['color'], dict) and 'hex' in topo['color']:
                elem_settings['text_color'] = topo['color']['hex']
            if 'fontSize' in topo:
                fs_str = str(topo['fontSize'])
                fs_match = re.match(r'^\s*([\d.]+)\s*([a-z%]*)\s*$', fs_str, re.IGNORECASE)
                if fs_match:
                    num_str, unit = fs_match.groups()
                    val = float(num_str)
                    if val.is_integer(): val = int(val)
                    elem_settings['font_size'] = {'size': val, 'unit': unit.lower() or 'px'}
            if 'fontWeight' in topo:
                elem_settings['font_weight'] = str(topo['fontWeight'])
            if 'textAlign' in topo:
                elem_settings['text_align'] = str(topo['textAlign'])

        if 'padding' in settings and isinstance(settings['padding'], dict):
            p = settings['padding']
            elem_settings['padding'] = {
                'top': p.get('top', '0px'),
                'right': p.get('right', '0px'),
                'bottom': p.get('bottom', '0px'),
                'left': p.get('left', '0px'),
                'unit': 'px'
            }

        if 'margin' in settings and isinstance(settings['margin'], dict):
            m = settings['margin']
            elem_settings['margin'] = {
                'top': m.get('top', '0px'),
                'right': m.get('right', '0px'),
                'bottom': m.get('bottom', '0px'),
                'left': m.get('left', '0px'),
                'unit': 'px'
            }

        widget_type = BRICKS_TO_ELEMENTOR_MAP.get(name, name)
        is_widget = widget_type not in ['section', 'column', 'container']

        elem_obj = {
            'id': generate_elementor_id(),
            'elType': 'widget' if is_widget else ('section' if name == 'section' else 'column'),
            'widgetType': widget_type if is_widget else None,
            'settings': elem_settings,
            'elements': []
        }

        children_ids = node.get('children', []) or []
        for cid in children_ids:
            if cid in nodes_by_id:
                child_elem = convert_node(nodes_by_id[cid])
                elem_obj['elements'].append(child_elem)

        return elem_obj

    root_nodes = [n for n in nodes if isinstance(n, dict) and n.get('parent') == 0]
    return [convert_node(r) for r in root_nodes]

# =====================================================================
# 3. PARSER HTML -> JSON BRICKS
# =====================================================================
def parse_html_to_bricks(html_string: str, remove_dom_bloat: bool = True) -> Dict[str, Any]:
    """Parse HTML to Bricks JSON format"""
    soup = BeautifulSoup(html_string, 'html.parser')
    flat_list = []
    ignored_tags = ['script', 'style', 'noscript', 'link', 'meta', 'title']
    
    def traverse_child(element, parent_id: Any = 0) -> Optional[str]:
        if element.name and element.name.lower() in ignored_tags:
            return None
        
        if not hasattr(element, 'name') or not element.name:
            return None
        
        tag = element.name.lower()
        node_id = generate_bricks_id()
        settings = {}
        
        style_attr = element.get('style', '')
        style_dict = {}
        for style_part in style_attr.split(';'):
            if ':' in style_part:
                prop, value = style_part.split(':', 1)
                style_dict[prop.strip().lower()] = value.strip()
        
        bg_color = style_dict.get('background-color', '')
        bg_hex = parse_color(bg_color)
        if bg_hex:
            settings['background'] = {'color': {'hex': bg_hex}}
        
        text_color = style_dict.get('color', '')
        text_hex = parse_color(text_color)
        if text_hex and text_hex != '#000000':
            settings['typography'] = settings.get('typography', {})
            settings['typography']['color'] = {'hex': text_hex}
        
        font_size = style_dict.get('font-size', '')
        if font_size and font_size != '16px':
            settings['typography'] = settings.get('typography', {})
            settings['typography']['fontSize'] = font_size
        
        font_weight = style_dict.get('font-weight', '')
        if font_weight and font_weight != '400':
            settings['typography'] = settings.get('typography', {})
            settings['typography']['fontWeight'] = font_weight
        
        text_align = style_dict.get('text-align', '')
        if text_align and text_align != 'start':
            settings['typography'] = settings.get('typography', {})
            settings['typography']['textAlign'] = text_align
        
        padding = get_spacing_object(
            style_dict.get('padding-top', ''),
            style_dict.get('padding-right', ''),
            style_dict.get('padding-bottom', ''),
            style_dict.get('padding-left', '')
        )
        if padding:
            settings['padding'] = padding
        
        margin = get_spacing_object(
            style_dict.get('margin-top', ''),
            style_dict.get('margin-right', ''),
            style_dict.get('margin-bottom', ''),
            style_dict.get('margin-left', '')
        )
        if margin:
            settings['margin'] = margin
        
        element_type = determine_element_type(tag, style_dict.get('display', 'block'))
        
        if tag in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
            element_type = 'heading'
            settings['tag'] = tag
            settings['text'] = element.get_text(strip=True)
        elif tag in ['p', 'span', 'strong', 'b']:
            element_type = 'text-basic'
            settings['text'] = element.get_text(strip=True)
        elif tag == 'img':
            element_type = 'image'
            image_obj = {'url': element.get('src', '')}
            if element.get('width'):
                image_obj['width'] = element.get('width')
            if element.get('height'):
                image_obj['height'] = element.get('height')
            settings['image'] = image_obj
        elif tag == 'a':
            element_type = 'button'
            settings['text'] = element.get_text(strip=True)
            settings['link'] = {'url': element.get('href', '')}
        
        if remove_dom_bloat and tag == 'div' and len(element.find_all(recursive=False)) == 1:
            has_styles = 'background' in settings or 'padding' in settings or 'margin' in settings
            if not has_styles:
                child = element.find_all(recursive=False)[0]
                return traverse_child(child, parent_id)
        
        node = {
            'id': node_id,
            'name': element_type,
            'parent': parent_id,
            'children': [],
            'settings': settings
        }
        
        if element_type in ['text-basic', 'icon', 'image']:
            flat_list.append(node)
            return node_id
        
        for child in element.find_all(recursive=False):
            if hasattr(child, 'name'):
                child_id = traverse_child(child, node_id)
                if child_id:
                    node['children'].append(child_id)
        
        flat_list.append(node)
        return node_id
    
    body = soup.find('body')
    if body:
        for child in body.find_all(recursive=False):
            if hasattr(child, 'name'):
                traverse_child(child, 0)
    else:
        for element in soup.children:
            if hasattr(element, 'name') and element.name:
                traverse_child(element, 0)

    root_node = {
        'id': generate_bricks_id(),
        'name': 'section',
        'parent': 0,
        'children': [n['id'] for n in flat_list if n['parent'] == 0],
        'settings': {}
    }
    
    flat_list.insert(0, root_node)
    
    return {
        'type': 'bricks',
        'version': '2.0',
        'nodes': flat_list
    }

# =====================================================================
# 4. PARSER HTML -> JSON ELEMENTOR
# =====================================================================
def parse_html_to_elementor(html_string: str, remove_dom_bloat: bool = True) -> List[Dict[str, Any]]:
    """Parse HTML to Elementor JSON format (array of widgets)"""
    soup = BeautifulSoup(html_string, 'html.parser')
    elementor_array = []
    ignored_tags = ['script', 'style', 'noscript', 'link', 'meta', 'title']
    
    def traverse_child(element, parent_id: str = "") -> Optional[Dict]:
        if element.name and element.name.lower() in ignored_tags:
            return None
        
        if not hasattr(element, 'name') or not element.name:
            return None
        
        tag = element.name.lower()
        settings = {}
        
        style_attr = element.get('style', '')
        style_dict = {}
        for style_part in style_attr.split(';'):
            if ':' in style_part:
                prop, value = style_part.split(':', 1)
                style_dict[prop.strip().lower()] = value.strip()
        
        bg_color = style_dict.get('background-color', '')
        bg_hex = parse_color(bg_color)
        if bg_hex:
            settings['background_color'] = bg_hex
        
        text_color = style_dict.get('color', '')
        text_hex = parse_color(text_color)
        if text_hex and text_hex != '#000000':
            settings['text_color'] = text_hex
        
        font_size = style_dict.get('font-size', '')
        if font_size and font_size != '16px':
            fs_match = re.match(r'^\s*([\d.]+)\s*([a-z%]*)\s*$', font_size, re.IGNORECASE)
            if fs_match:
                num_str, unit = fs_match.groups()
                size_val = float(num_str)
                if size_val.is_integer():
                    size_val = int(size_val)
                settings['font_size'] = {'size': size_val, 'unit': unit.lower() or 'px'}
        
        font_weight = style_dict.get('font-weight', '')
        if font_weight and font_weight != '400':
            settings['font_weight'] = font_weight
        
        text_align = style_dict.get('text-align', '')
        if text_align and text_align != 'start':
            settings['text_align'] = text_align
        
        padding_obj = get_spacing_object(
            style_dict.get('padding-top', ''),
            style_dict.get('padding-right', ''),
            style_dict.get('padding-bottom', ''),
            style_dict.get('padding-left', '')
        )
        if padding_obj:
            settings['padding'] = {
                'top': padding_obj.get('top', '0px'),
                'right': padding_obj.get('right', '0px'),
                'bottom': padding_obj.get('bottom', '0px'),
                'left': padding_obj.get('left', '0px'),
                'unit': 'px'
            }
        
        margin_obj = get_spacing_object(
            style_dict.get('margin-top', ''),
            style_dict.get('margin-right', ''),
            style_dict.get('margin-bottom', ''),
            style_dict.get('margin-left', '')
        )
        if margin_obj:
            settings['margin'] = {
                'top': margin_obj.get('top', '0px'),
                'right': margin_obj.get('right', '0px'),
                'bottom': margin_obj.get('bottom', '0px'),
                'left': margin_obj.get('left', '0px'),
                'unit': 'px'
            }
        
        widget_type = BRICKS_TO_ELEMENTOR_MAP.get(
            determine_element_type(tag), 
            determine_element_type(tag)
        )
        is_widget = widget_type not in ['section', 'column', 'container']
        
        if tag in ['h1', 'h2', 'h3', 'h4', 'h5', 'h6']:
            widget_type = 'heading'
            settings['title'] = element.get_text(strip=True)
            settings['header_size'] = tag
        elif tag in ['p', 'span', 'strong', 'b']:
            widget_type = 'text-editor'
            settings['editor'] = element.get_text(strip=True)
        elif tag == 'img':
            widget_type = 'image'
            image_obj = {'url': element.get('src', '')}
            if element.get('width'):
                image_obj['width'] = element.get('width')
            if element.get('height'):
                image_obj['height'] = element.get('height')
            settings['image'] = image_obj
        elif tag == 'a':
            widget_type = 'button'
            settings['text'] = element.get_text(strip=True)
            settings['link'] = {'url': element.get('href', '')}
        
        widget = {
            'id': generate_elementor_id(),
            'elType': 'widget' if is_widget else 'section' if tag == 'section' else 'column',
            'widgetType': widget_type if is_widget else None,
            'settings': settings,
            'elements': []
        }
        
        if widget_type in ['text-editor', 'icon', 'image']:
            return widget
        
        for child in element.find_all(recursive=False):
            if hasattr(child, 'name'):
                child_widget = traverse_child(child, widget['id'])
                if child_widget:
                    widget['elements'].append(child_widget)
        
        return widget
    
    body = soup.find('body')
    if body:
        for child in body.find_all(recursive=False):
            if hasattr(child, 'name'):
                widget = traverse_child(child)
                if widget:
                    elementor_array.append(widget)
    else:
        for element in soup.children:
            if hasattr(element, 'name') and element.name:
                widget = traverse_child(element)
                if widget:
                    elementor_array.append(widget)

    return elementor_array
