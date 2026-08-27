/**
 * Elementor <-> Bricks Converter Engine (Pure JavaScript)
 * Author: @leddhany (https://github.com/dhanyled)
 * Version: 2.1.0
 * Supports browser (client-side) and Node.js (Netlify functions / CLI).
 */

(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.ConverterEngine = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {

    function generateBricksId() {
        const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
        let randStr = '';
        for (let i = 0; i < 8; i++) {
            randStr += chars.charAt(Math.floor(Math.random() * chars.length));
        }
        return `brxe-${randStr}`;
    }

    function generateElementorId() {
        const hex = '0123456789abcdef';
        let randStr = '';
        for (let i = 0; i < 14; i++) {
            randStr += hex.charAt(Math.floor(Math.random() * hex.length));
        }
        return `e${randStr}`;
    }

    function parseColor(colorStr) {
        if (!colorStr || typeof colorStr !== 'string') return null;
        const trimmed = colorStr.trim();
        if (!trimmed) return null;

        const rgbaMatch = trimmed.match(/^rgba\((\d+),\s*(\d+),\s*(\d+),\s*([\d.]+)\)/i);
        if (rgbaMatch) {
            const r = parseInt(rgbaMatch[1], 10);
            const g = parseInt(rgbaMatch[2], 10);
            const b = parseInt(rgbaMatch[3], 10);
            const alpha = parseFloat(rgbaMatch[4]);
            if (alpha === 0) return null;
            const aHex = Math.round(Math.min(255, Math.max(0, alpha * 255))).toString(16).padStart(2, '0');
            const rHex = Math.min(255, Math.max(0, r)).toString(16).padStart(2, '0');
            const gHex = Math.min(255, Math.max(0, g)).toString(16).padStart(2, '0');
            const bHex = Math.min(255, Math.max(0, b)).toString(16).padStart(2, '0');
            return `#${rHex}${gHex}${bHex}${aHex}`;
        }

        const rgbMatch = trimmed.match(/^rgb\((\d+),\s*(\d+),\s*(\d+)\)/i);
        if (rgbMatch) {
            const r = parseInt(rgbMatch[1], 10);
            const g = parseInt(rgbMatch[2], 10);
            const b = parseInt(rgbMatch[3], 10);
            const rHex = Math.min(255, Math.max(0, r)).toString(16).padStart(2, '0');
            const gHex = Math.min(255, Math.max(0, g)).toString(16).padStart(2, '0');
            const bHex = Math.min(255, Math.max(0, b)).toString(16).padStart(2, '0');
            return `#${rHex}${gHex}${bHex}`;
        }

        return trimmed;
    }

    function getSpacingObject(top, right, bottom, left) {
        function fmt(val) {
            if (val === null || val === undefined) return null;
            const s = String(val).trim();
            if (!s || s === '0' || s === '0px') return null;
            return s;
        }
        const t = fmt(top);
        const r = fmt(right);
        const b = fmt(bottom);
        const l = fmt(left);
        const spacing = {};
        if (t !== null) spacing.top = t;
        if (r !== null) spacing.right = r;
        if (b !== null) spacing.bottom = b;
        if (l !== null) spacing.left = l;
        return Object.keys(spacing).length > 0 ? spacing : null;
    }

    function parseInlineStyles(styleAttr) {
        const styleDict = {};
        if (!styleAttr || typeof styleAttr !== 'string') return styleDict;
        const parts = styleAttr.split(';');
        for (const part of parts) {
            const idx = part.indexOf(':');
            if (idx > -1) {
                const prop = part.slice(0, idx).trim().toLowerCase();
                const val = part.slice(idx + 1).trim();
                if (prop && val) {
                    styleDict[prop] = val;
                }
            }
        }
        return styleDict;
    }

    const ELEMENTOR_TO_BRICKS_MAP = {
        "section": "section",
        "column": "container",
        "container": "container",
        "heading": "heading",
        "text-editor": "text-basic",
        "button": "button",
        "image": "image",
        "icon-list": "list",
        "divider": "divider"
    };

    const BRICKS_TO_ELEMENTOR_MAP = {
        "section": "section",
        "container": "column",
        "heading": "heading",
        "text-basic": "text-editor",
        "button": "button",
        "image": "image",
        "icon": "icon",
        "divider": "divider"
    };

    function determineElementType(tag, computedDisplay = 'block') {
        const lower = (tag || '').toLowerCase();
        if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(lower)) {
            return 'heading';
        } else if (['p', 'span', 'strong', 'b'].includes(lower)) {
            return 'text-basic';
        } else if (lower === 'img') {
            return 'image';
        } else if (lower === 'a') {
            return 'button';
        } else if (['svg', 'i'].includes(lower)) {
            return 'icon';
        } else if (lower === 'section') {
            return 'section';
        } else if (lower === 'hr') {
            return 'divider';
        } else if (['flex', 'grid'].includes(computedDisplay)) {
            return 'container';
        } else {
            return 'block';
        }
    }

    // =====================================================================
    // 1. PARSER JSON ELEMENTOR -> JSON BRICKS
    // =====================================================================
    function parseElementorToBricks(elementorData, removeDomBloat = true) {
        if (!elementorData) {
            return { nodes: [], type: "bricks", version: "2.0" };
        }

        if (typeof elementorData === 'string') {
            try {
                elementorData = JSON.parse(elementorData);
            } catch (e) {
                return { nodes: [], type: "bricks", version: "2.0" };
            }
        }

        const dataList = Array.isArray(elementorData) ? elementorData : [elementorData];
        const flatNodes = [];

        function traverseNode(nodeData, parentId = 0) {
            if (!nodeData || typeof nodeData !== 'object') {
                return null;
            }

            const elType = nodeData.elType || '';
            const widgetType = nodeData.widgetType || '';
            const settings = nodeData.settings || {};

            let bricksName = 'div';
            if (elType === 'section') {
                bricksName = 'section';
            } else if (elType === 'column') {
                bricksName = 'container';
            } else if (elType === 'widget') {
                bricksName = ELEMENTOR_TO_BRICKS_MAP[widgetType] || 'text-basic';
            }

            const bricksSettings = {};

            // Ekstraksi konten esensial
            if (bricksName === 'heading' && settings.title !== undefined) {
                bricksSettings.text = settings.title;
                if (settings.header_size !== undefined) {
                    bricksSettings.tag = settings.header_size;
                }
            } else if (bricksName === 'text-basic' && settings.editor !== undefined) {
                bricksSettings.text = settings.editor;
            } else if (bricksName === 'button') {
                if (settings.text !== undefined) {
                    bricksSettings.text = settings.text;
                }
                if (settings.link && typeof settings.link === 'object') {
                    bricksSettings.link = { url: settings.link.url || '' };
                }
            } else if (bricksName === 'image' && settings.image && typeof settings.image === 'object') {
                bricksSettings.image = { url: settings.image.url || '' };
            }

            // Ekstraksi styling
            if ('background_color' in settings) {
                const bgHex = parseColor(settings.background_color);
                if (bgHex) {
                    bricksSettings.background = { color: { hex: bgHex } };
                }
            }

            const typography = {};
            if ('text_color' in settings) {
                const tHex = parseColor(settings.text_color);
                if (tHex) {
                    typography.color = { hex: tHex };
                }
            }
            if ('font_size' in settings) {
                const fs = settings.font_size;
                if (fs && typeof fs === 'object') {
                    const size = fs.size;
                    const unit = fs.unit || 'px';
                    if (size !== null && size !== undefined) {
                        typography.fontSize = `${size}${unit}`;
                    }
                } else if (typeof fs === 'string' || typeof fs === 'number') {
                    typography.fontSize = String(fs);
                }
            }
            if ('font_weight' in settings) {
                typography.fontWeight = String(settings.font_weight);
            }
            if ('text_align' in settings) {
                typography.textAlign = String(settings.text_align);
            }

            if (Object.keys(typography).length > 0) {
                bricksSettings.typography = typography;
            }

            if (settings.padding && typeof settings.padding === 'object') {
                const p = settings.padding;
                const padObj = getSpacingObject(p.top, p.right, p.bottom, p.left);
                if (padObj) {
                    bricksSettings.padding = padObj;
                }
            }

            if (settings.margin && typeof settings.margin === 'object') {
                const m = settings.margin;
                const marObj = getSpacingObject(m.top, m.right, m.bottom, m.left);
                if (marObj) {
                    bricksSettings.margin = marObj;
                }
            }

            const currentId = generateBricksId();
            const nodeObj = {
                id: currentId,
                name: bricksName,
                parent: parentId,
                children: [],
                settings: bricksSettings
            };

            flatNodes.push(nodeObj);

            const childElements = nodeData.elements || [];
            for (const child of childElements) {
                const childId = traverseNode(child, currentId);
                if (childId) {
                    nodeObj.children.push(childId);
                }
            }

            return currentId;
        }

        for (const item of dataList) {
            traverseNode(item, 0);
        }

        const hasRootSection = flatNodes.some(n => n.name === 'section' && n.parent === 0);
        if (!hasRootSection && flatNodes.length > 0) {
            const rootId = generateBricksId();
            const rootChildren = flatNodes.filter(n => n.parent === 0).map(n => n.id);
            for (const n of flatNodes) {
                if (n.parent === 0) {
                    n.parent = rootId;
                }
            }
            flatNodes.unshift({
                id: rootId,
                name: 'section',
                parent: 0,
                children: rootChildren,
                settings: {}
            });
        }

        return {
            type: 'bricks',
            version: '2.0',
            nodes: flatNodes
        };
    }

    // =====================================================================
    // 2. PARSER JSON BRICKS -> JSON ELEMENTOR
    // =====================================================================
    function parseBricksToElementor(bricksData, removeDomBloat = true) {
        if (!bricksData) return [];

        if (typeof bricksData === 'string') {
            try {
                bricksData = JSON.parse(bricksData);
            } catch (e) {
                return [];
            }
        }

        const nodes = Array.isArray(bricksData)
            ? bricksData
            : (bricksData && Array.isArray(bricksData.nodes) ? bricksData.nodes : []);

        if (!nodes.length) return [];

        const nodesById = {};
        for (const n of nodes) {
            if (n && typeof n === 'object' && n.id) {
                nodesById[n.id] = n;
            }
        }

        function convertNode(node) {
            const name = node.name || 'div';
            const settings = node.settings || {};
            const elemSettings = {};

            if (name === 'heading') {
                if (settings.text !== undefined) elemSettings.title = settings.text;
                if (settings.tag !== undefined) elemSettings.header_size = settings.tag;
            } else if (name === 'text-basic') {
                if (settings.text !== undefined) elemSettings.editor = settings.text;
            } else if (name === 'button') {
                if (settings.text !== undefined) elemSettings.text = settings.text;
                if (settings.link && typeof settings.link === 'object') {
                    elemSettings.link = { url: settings.link.url || '' };
                }
            } else if (name === 'image') {
                if (settings.image && typeof settings.image === 'object') {
                    elemSettings.image = { url: settings.image.url || '' };
                }
            }

            if (settings.background && typeof settings.background === 'object') {
                const bg = settings.background;
                if (bg.color && bg.color.hex) {
                    elemSettings.background_color = bg.color.hex;
                }
            }

            if (settings.typography && typeof settings.typography === 'object') {
                const topo = settings.typography;
                if (topo.color && topo.color.hex) {
                    elemSettings.text_color = topo.color.hex;
                }
                if (topo.fontSize !== undefined) {
                    const fsStr = String(topo.fontSize);
                    const fsMatch = fsStr.match(/^\s*([\d.]+)\s*([a-z%]*)\s*$/i);
                    if (fsMatch) {
                        const val = parseFloat(fsMatch[1]);
                        const unit = (fsMatch[2] || 'px').toLowerCase();
                        elemSettings.font_size = {
                            size: Number.isInteger(val) ? parseInt(val, 10) : val,
                            unit: unit
                        };
                    }
                }
                if (topo.fontWeight !== undefined) {
                    elemSettings.font_weight = String(topo.fontWeight);
                }
                if (topo.textAlign !== undefined) {
                    elemSettings.text_align = String(topo.textAlign);
                }
            }

            if (settings.padding && typeof settings.padding === 'object') {
                const p = settings.padding;
                elemSettings.padding = {
                    top: p.top || '0px',
                    right: p.right || '0px',
                    bottom: p.bottom || '0px',
                    left: p.left || '0px',
                    unit: 'px'
                };
            }

            if (settings.margin && typeof settings.margin === 'object') {
                const m = settings.margin;
                elemSettings.margin = {
                    top: m.top || '0px',
                    right: m.right || '0px',
                    bottom: m.bottom || '0px',
                    left: m.left || '0px',
                    unit: 'px'
                };
            }

            const widgetType = BRICKS_TO_ELEMENTOR_MAP[name] || name;
            const isWidget = !['section', 'column', 'container'].includes(widgetType);

            const elemObj = {
                id: generateElementorId(),
                elType: isWidget ? 'widget' : (name === 'section' ? 'section' : 'column'),
                widgetType: isWidget ? widgetType : null,
                settings: elemSettings,
                elements: []
            };

            const childrenIds = node.children || [];
            for (const cid of childrenIds) {
                if (nodesById[cid]) {
                    elemObj.elements.push(convertNode(nodesById[cid]));
                }
            }

            return elemObj;
        }

        const rootNodes = nodes.filter(n => n && typeof n === 'object' && n.parent === 0);
        return rootNodes.map(r => convertNode(r));
    }

    // =====================================================================
    // 3. PARSER HTML -> JSON BRICKS
    // =====================================================================
    function parseHtmlToBricks(htmlString, removeDomBloat = true, domDocument = null) {
        if (!htmlString || typeof htmlString !== 'string') {
            return { nodes: [], type: "bricks", version: "2.0" };
        }

        let doc = domDocument;
        if (!doc) {
            if (typeof DOMParser !== 'undefined') {
                const parser = new DOMParser();
                doc = parser.parseFromString(htmlString, 'text/html');
            } else {
                throw new Error("DOMParser is not available in current environment");
            }
        }

        const flatList = [];
        const ignoredTags = new Set(['script', 'style', 'noscript', 'link', 'meta', 'title', 'head']);

        function traverseChild(element, parentId = 0) {
            if (!element || !element.tagName) return null;
            const tag = element.tagName.toLowerCase();
            if (ignoredTags.has(tag)) return null;

            const nodeId = generateBricksId();
            const settings = {};

            const styleAttr = element.getAttribute('style') || '';
            const styleDict = parseInlineStyles(styleAttr);

            const bgColor = styleDict['background-color'];
            const bgHex = parseColor(bgColor);
            if (bgHex) {
                settings.background = { color: { hex: bgHex } };
            }

            const textColor = styleDict['color'];
            const textHex = parseColor(textColor);
            if (textHex && textHex.toLowerCase() !== '#000000') {
                settings.typography = settings.typography || {};
                settings.typography.color = { hex: textHex };
            }

            const fontSize = styleDict['font-size'];
            if (fontSize && fontSize !== '16px') {
                settings.typography = settings.typography || {};
                settings.typography.fontSize = fontSize;
            }

            const fontWeight = styleDict['font-weight'];
            if (fontWeight && fontWeight !== '400') {
                settings.typography = settings.typography || {};
                settings.typography.fontWeight = fontWeight;
            }

            const textAlign = styleDict['text-align'];
            if (textAlign && textAlign !== 'start') {
                settings.typography = settings.typography || {};
                settings.typography.textAlign = textAlign;
            }

            const padding = getSpacingObject(
                styleDict['padding-top'],
                styleDict['padding-right'],
                styleDict['padding-bottom'],
                styleDict['padding-left']
            );
            if (padding) settings.padding = padding;

            const margin = getSpacingObject(
                styleDict['margin-top'],
                styleDict['margin-right'],
                styleDict['margin-bottom'],
                styleDict['margin-left']
            );
            if (margin) settings.margin = margin;

            let elementType = determineElementType(tag, styleDict['display'] || 'block');

            if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)) {
                elementType = 'heading';
                settings.tag = tag;
                settings.text = (element.textContent || '').trim();
            } else if (['p', 'span', 'strong', 'b'].includes(tag)) {
                elementType = 'text-basic';
                settings.text = (element.textContent || '').trim();
            } else if (tag === 'img') {
                elementType = 'image';
                const imageObj = { url: element.getAttribute('src') || '' };
                if (element.getAttribute('width')) imageObj.width = element.getAttribute('width');
                if (element.getAttribute('height')) imageObj.height = element.getAttribute('height');
                settings.image = imageObj;
            } else if (tag === 'a') {
                elementType = 'button';
                settings.text = (element.textContent || '').trim();
                settings.link = { url: element.getAttribute('href') || '' };
            }

            // Remove DOM bloat: wrapper div without custom styling with 1 child
            if (removeDomBloat && tag === 'div' && element.children.length === 1) {
                const hasStyles = ('background' in settings) || ('padding' in settings) || ('margin' in settings);
                if (!hasStyles) {
                    const child = element.children[0];
                    return traverseChild(child, parentId);
                }
            }

            const node = {
                id: nodeId,
                name: elementType,
                parent: parentId,
                children: [],
                settings: settings
            };

            if (['text-basic', 'icon', 'image'].includes(elementType)) {
                flatList.push(node);
                return nodeId;
            }

            for (const child of element.children) {
                const childId = traverseChild(child, nodeId);
                if (childId) {
                    node.children.push(childId);
                }
            }

            flatList.push(node);
            return nodeId;
        }

        const body = doc.body;
        const targetElements = (body && body.children.length > 0) ? body.children : doc.children;

        for (const child of targetElements) {
            traverseChild(child, 0);
        }

        const rootNode = {
            id: generateBricksId(),
            name: 'section',
            parent: 0,
            children: flatList.filter(n => n.parent === 0).map(n => n.id),
            settings: {}
        };

        flatList.unshift(rootNode);

        return {
            type: 'bricks',
            version: '2.0',
            nodes: flatList
        };
    }

    // =====================================================================
    // 4. PARSER HTML -> JSON ELEMENTOR
    // =====================================================================
    function parseHtmlToElementor(htmlString, removeDomBloat = true, domDocument = null) {
        if (!htmlString || typeof htmlString !== 'string') {
            return [];
        }

        let doc = domDocument;
        if (!doc) {
            if (typeof DOMParser !== 'undefined') {
                const parser = new DOMParser();
                doc = parser.parseFromString(htmlString, 'text/html');
            } else {
                throw new Error("DOMParser is not available in current environment");
            }
        }

        const elementorArray = [];
        const ignoredTags = new Set(['script', 'style', 'noscript', 'link', 'meta', 'title', 'head']);

        function traverseChild(element, parentId = "") {
            if (!element || !element.tagName) return null;
            const tag = element.tagName.toLowerCase();
            if (ignoredTags.has(tag)) return null;

            const settings = {};
            const styleAttr = element.getAttribute('style') || '';
            const styleDict = parseInlineStyles(styleAttr);

            const bgColor = styleDict['background-color'];
            const bgHex = parseColor(bgColor);
            if (bgHex) settings.background_color = bgHex;

            const textColor = styleDict['color'];
            const textHex = parseColor(textColor);
            if (textHex && textHex.toLowerCase() !== '#000000') {
                settings.text_color = textHex;
            }

            const fontSize = styleDict['font-size'];
            if (fontSize && fontSize !== '16px') {
                const fsMatch = fontSize.match(/^\s*([\d.]+)\s*([a-z%]*)\s*$/i);
                if (fsMatch) {
                    const sizeVal = parseFloat(fsMatch[1]);
                    const unit = (fsMatch[2] || 'px').toLowerCase();
                    settings.font_size = {
                        size: Number.isInteger(sizeVal) ? parseInt(sizeVal, 10) : sizeVal,
                        unit: unit
                    };
                }
            }

            const fontWeight = styleDict['font-weight'];
            if (fontWeight && fontWeight !== '400') {
                settings.font_weight = fontWeight;
            }

            const textAlign = styleDict['text-align'];
            if (textAlign && textAlign !== 'start') {
                settings.text_align = textAlign;
            }

            const paddingObj = getSpacingObject(
                styleDict['padding-top'],
                styleDict['padding-right'],
                styleDict['padding-bottom'],
                styleDict['padding-left']
            );
            if (paddingObj) {
                settings.padding = {
                    top: paddingObj.top || '0px',
                    right: paddingObj.right || '0px',
                    bottom: paddingObj.bottom || '0px',
                    left: paddingObj.left || '0px',
                    unit: 'px'
                };
            }

            const marginObj = getSpacingObject(
                styleDict['margin-top'],
                styleDict['margin-right'],
                styleDict['margin-bottom'],
                styleDict['margin-left']
            );
            if (marginObj) {
                settings.margin = {
                    top: marginObj.top || '0px',
                    right: marginObj.right || '0px',
                    bottom: marginObj.bottom || '0px',
                    left: marginObj.left || '0px',
                    unit: 'px'
                };
            }

            let widgetType = BRICKS_TO_ELEMENTOR_MAP[determineElementType(tag)] || determineElementType(tag);
            let isWidget = !['section', 'column', 'container'].includes(widgetType);

            if (['h1', 'h2', 'h3', 'h4', 'h5', 'h6'].includes(tag)) {
                widgetType = 'heading';
                settings.title = (element.textContent || '').trim();
                settings.header_size = tag;
            } else if (['p', 'span', 'strong', 'b'].includes(tag)) {
                widgetType = 'text-editor';
                settings.editor = (element.textContent || '').trim();
            } else if (tag === 'img') {
                widgetType = 'image';
                const imageObj = { url: element.getAttribute('src') || '' };
                if (element.getAttribute('width')) imageObj.width = element.getAttribute('width');
                if (element.getAttribute('height')) imageObj.height = element.getAttribute('height');
                settings.image = imageObj;
            } else if (tag === 'a') {
                widgetType = 'button';
                settings.text = (element.textContent || '').trim();
                settings.link = { url: element.getAttribute('href') || '' };
            }

            const widget = {
                id: generateElementorId(),
                elType: isWidget ? 'widget' : (tag === 'section' ? 'section' : 'column'),
                widgetType: isWidget ? widgetType : null,
                settings: settings,
                elements: []
            };

            if (['text-editor', 'icon', 'image'].includes(widgetType)) {
                return widget;
            }

            for (const child of element.children) {
                const childWidget = traverseChild(child, widget.id);
                if (childWidget) {
                    widget.elements.push(childWidget);
                }
            }

            return widget;
        }

        const body = doc.body;
        const targetElements = (body && body.children.length > 0) ? body.children : doc.children;

        for (const child of targetElements) {
            const widget = traverseChild(child);
            if (widget) {
                elementorArray.push(widget);
            }
        }

        return elementorArray;
    }

    return {
        generateBricksId,
        generateElementorId,
        parseColor,
        getSpacingObject,
        determineElementType,
        parseElementorToBricks,
        parseBricksToElementor,
        parseHtmlToBricks,
        parseHtmlToElementor
    };
}));
