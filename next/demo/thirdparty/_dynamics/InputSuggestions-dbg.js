sap.ui.define(['require', 'exports', 'demo/util/app/thirdparty/webcomponents', 'demo/util/app/thirdparty/Input2'], (function (require, exports, webcomponentsBase, Input) { 'use strict';

    const r$1=e=>{if(!e||e.hasAttribute("data-sap-no-tab-ref")||Input.i$1(e))return  false;const t=e.getAttribute("tabindex");if(t!=null)return parseInt(t)>=0;const n=e.nodeName.toLowerCase();return n==="a"||/^(input|select|textarea|button|object)$/.test(n)?!e.disabled:false};

    const b=e=>l(e.tagName==="SLOT"?[e]:[...e.children]),l=(e,n)=>{const a=n||[];return e&&e.forEach(r=>{if(r.nodeType===Node.TEXT_NODE||r.nodeType===Node.COMMENT_NODE)return;const t=r;if(!t.hasAttribute("data-sap-no-tab-ref"))if(r$1(t)&&a.push(t),t.tagName==="SLOT")l(t.assignedElements(),a);else {const s=t.shadowRoot?t.shadowRoot.children:t.children;l([...s],a);}}),a};

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var styles$2 = `:host{box-sizing:border-box;height:var(--_ui5_list_item_base_height);background-color:var(--ui5-listitem-background-color);border-bottom:.0625rem solid transparent}:host(:not([hidden])){display:block}:host([disabled]){opacity:var(--_ui5-listitembase_disabled_opacity);pointer-events:none}:host([actionable]:not([disabled]):not([ui5-li-group-header])){cursor:pointer}:host([has-border]){border-bottom:var(--ui5-listitem-border-bottom)}:host([selected]){background-color:var(--sapList_SelectionBackgroundColor);border-bottom:var(--ui5-listitem-selected-border-bottom)}:host([selected]) .ui5-li-additional-text{text-shadow:var(--sapContent_TextShadow)}:host([actionable]:not([active]):not(:active):not([selected]):not([ui5-li-group-header]):hover){background-color:var(--sapList_Hover_Background)}:host([actionable]:not([active]):not(:active):not([selected]):not([ui5-li-group-header]):hover) .ui5-li-additional-text{text-shadow:var(--sapContent_TextShadow)}:host([actionable][selected]:not([active]):not(:active):not([data-moving]):hover){background-color:var(--sapList_Hover_SelectionBackground)}:host([active][actionable]:not([data-moving])),:host([active][actionable][selected]:not([data-moving])){background-color:var(--sapList_Active_Background);border-bottom-color:var(--sapList_Active_Background)}:host([desktop]:not([data-moving])) .ui5-li-root.ui5-li--focusable:focus:after,:host([desktop][focused]:not([data-moving])) .ui5-li-root.ui5-li--focusable:after,:host(:not([data-moving])) .ui5-li-root.ui5-li--focusable:focus-visible:after,:host([desktop]:not([data-moving])) .ui5-li-root .ui5-li-content:focus:after,:host([desktop][focused]:not([data-moving])) .ui5-li-root .ui5-li-content:after,:host(:not([data-moving])) .ui5-li-root .ui5-li-content:focus-visible:after{content:"";border:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);position:absolute;inset:.125rem;pointer-events:none}.ui5-li-root{position:relative;display:flex;align-items:center;width:100%;height:100%;padding:var(--_ui5_list_item_base_padding);box-sizing:border-box;background-color:inherit}.ui5-li-root.ui5-li--focusable{outline:none}.ui5-li-content{display:flex;align-items:center;flex:auto;overflow:hidden;max-width:100%;font-family:var(--sapFontFamily);color:var(--sapList_TextColor)}.ui5-li-content .ui5-li-title{color:var(--sapList_TextColor);font-size:var(--_ui5_list_item_title_size)}.ui5-li-text-wrapper{display:flex;flex-direction:row;justify-content:space-between;flex:var(--_ui5_li_text_wrapper_flex, auto);min-width:1px;line-height:normal}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var draggableElementStyles = `[draggable=true]{cursor:grab!important}[draggable=true][data-moving]{cursor:grabbing!important;opacity:var(--sapContent_DisabledOpacity)}
`;

    var __decorate$g = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    /**
     * @class
     * A class to serve as a foundation
     * for the `ListItem` and `ListItemGroupHeader` classes.
     * @constructor
     * @abstract
     * @extends UI5Element
     * @public
     */
    let ListItemBase = class ListItemBase extends webcomponentsBase.b {
        constructor() {
            super(...arguments);
            /**
             * Defines the selected state of the component.
             * @default false
             * @private
             */
            this.selected = false;
            /**
             * Defines whether the item is movable.
             * @default false
             * @private
             * @since 2.0.0
             */
            this.movable = false;
            /**
            * Defines if the list item should display its bottom border.
            * @private
            */
            this.hasBorder = false;
            /**
            * Defines whether `ui5-li` is in disabled state.
            *
            * **Note:** A disabled `ui5-li` is noninteractive.
            * @default false
            * @protected
            * @since 1.0.0
            */
            this.disabled = false;
            /**
             * Indicates if the element is on focus
             * @private
             */
            this.focused = false;
            /**
             * Indicates if the list item is actionable, e.g has hover and pressed effects.
             * @private
             */
            this.actionable = false;
        }
        onEnterDOM() {
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
        }
        onBeforeRendering() {
            this.actionable = true;
        }
        _onfocusin(e) {
            this.fireDecoratorEvent("request-tabindex-change", e);
            if (e.target !== this.getFocusDomRef()) {
                return;
            }
            this.fireDecoratorEvent("_focused", e);
        }
        _onkeydown(e) {
            if (webcomponentsBase.x(e)) {
                return this._handleTabNext(e);
            }
            if (webcomponentsBase.V(e)) {
                return this._handleTabPrevious(e);
            }
            if (this.getFocusDomRef().matches(":has(:focus-within)")) {
                return;
            }
            if (this._isSpace(e)) {
                e.preventDefault();
            }
            if (this._isEnter(e)) {
                this.fireItemPress(e);
            }
        }
        _onkeyup(e) {
            if (this.getFocusDomRef().matches(":has(:focus-within)")) {
                return;
            }
            if (this._isSpace(e)) {
                this.fireItemPress(e);
            }
        }
        _onclick(e) {
            if (this.getFocusDomRef().matches(":has(:focus-within)") || this._isDisabledInteractiveContentClicked(e)) {
                return;
            }
            e.stopPropagation();
            this.fireItemPress(e);
        }
        _isDisabledInteractiveContentClicked(e) {
            const path = e.composedPath();
            const focusDomRef = this.getFocusDomRef();
            return path.some(target => {
                if (!(target instanceof HTMLElement)) {
                    return false;
                }
                if (target === this || target === focusDomRef) {
                    return false;
                }
                if (!this._isNativeInteractiveElement(target) && !this._isCustomInteractiveElement(target)) {
                    return false;
                }
                return this._isElementDisabled(target);
            });
        }
        _isNativeInteractiveElement(target) {
            return target.matches("button, input, select, textarea");
        }
        _isCustomInteractiveElement(target) {
            const targetWithDisabled = target;
            return target.tagName.includes("-")
                && ("disabled" in targetWithDisabled || target.hasAttribute("aria-disabled"));
        }
        _isElementDisabled(target) {
            const targetWithDisabled = target;
            if (typeof targetWithDisabled.disabled === "boolean") {
                return targetWithDisabled.disabled;
            }
            return target.getAttribute("aria-disabled") === "true";
        }
        /**
         * Override from subcomponent, if needed
         */
        _isSpace(e) {
            return webcomponentsBase.A(e);
        }
        /**
         * Override from subcomponent, if needed
         */
        _isEnter(e) {
            return webcomponentsBase.b$1(e);
        }
        fireItemPress(e) {
            if (this.disabled || !this._pressable) {
                return;
            }
            if (webcomponentsBase.b$1(e)) {
                e.preventDefault();
            }
            this.fireDecoratorEvent("click", { item: this, originalEvent: e });
            this.fireDecoratorEvent("_press", { item: this, selected: this.selected, key: e.key });
        }
        _handleTabNext(e) {
            if (this.shouldForwardTabAfter()) {
                if (!this.fireDecoratorEvent("forward-after")) {
                    e.preventDefault();
                }
            }
        }
        _handleTabPrevious(e) {
            const target = e.target;
            if (this.shouldForwardTabBefore(target)) {
                if (!this.fireDecoratorEvent("forward-before")) {
                    e.preventDefault();
                }
            }
        }
        /**
         * Determines if th current list item either has no tabbable content or
         * [Tab] is performed onto the last tabbale content item.
         */
        shouldForwardTabAfter() {
            const aContent = b(this.getFocusDomRef());
            return aContent.length === 0 || (aContent[aContent.length - 1] === webcomponentsBase.t());
        }
        /**
         * Determines if the current list item is target of [SHIFT+TAB].
         */
        shouldForwardTabBefore(target) {
            return this.getFocusDomRef() === target;
        }
        get classes() {
            return {
                main: {
                    "ui5-li-root": true,
                    "ui5-li--focusable": this._focusable,
                },
            };
        }
        get _ariaDisabled() {
            return this.disabled ? true : undefined;
        }
        get _focusable() {
            return !this.disabled;
        }
        get _pressable() {
            return true;
        }
        get hasConfigurableMode() {
            return false;
        }
        get _effectiveTabIndex() {
            if (!this._focusable) {
                return -1;
            }
            if (this.selected) {
                return 0;
            }
            return this.forcedTabIndex ? parseInt(this.forcedTabIndex) : undefined;
        }
        get isListItemBase() {
            return true;
        }
    };
    __decorate$g([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemBase.prototype, "selected", void 0);
    __decorate$g([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemBase.prototype, "movable", void 0);
    __decorate$g([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemBase.prototype, "hasBorder", void 0);
    __decorate$g([
        webcomponentsBase.s()
    ], ListItemBase.prototype, "forcedTabIndex", void 0);
    __decorate$g([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemBase.prototype, "disabled", void 0);
    __decorate$g([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemBase.prototype, "focused", void 0);
    __decorate$g([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemBase.prototype, "actionable", void 0);
    ListItemBase = __decorate$g([
        webcomponentsBase.m({
            renderer: Input.y,
            styles: [styles$2, draggableElementStyles],
        })
        /**
         * Fired when the component is activated either with a mouse/tap or by using the Enter or Space key.
         *
         * **Note:** The event will not be fired if the `disabled` property is set to `true`.
         *
         * @since 2.23.0
         * @public
         * @param {Event} originalEvent The original event from the user interaction.
         */
        ,
        Input.l("click", {
            bubbles: true,
        }),
        Input.l("request-tabindex-change", {
            bubbles: true,
        }),
        Input.l("_press", {
            bubbles: true,
        }),
        Input.l("_focused", {
            bubbles: true,
        }),
        Input.l("forward-after", {
            bubbles: true,
            cancelable: true,
        }),
        Input.l("forward-before", {
            bubbles: true,
            cancelable: true,
        })
    ], ListItemBase);
    var ListItemBase$1 = ListItemBase;

    function ListItemBaseTemplate(hooks, injectedProps) {
        const listItemContent = hooks?.listItemContent || defaultListItemContent;
        return (Input.jsx("li", { part: "native-li", "data-sap-focus-ref": true, tabindex: this._effectiveTabIndex, class: this.classes.main, draggable: this.movable, role: injectedProps?.role, title: injectedProps?.title, "aria-selected": injectedProps?.role === "option" ? this.selected : undefined, ...(injectedProps?.ariaSetsize !== undefined && { "aria-setsize": injectedProps.ariaSetsize }), ...(injectedProps?.ariaPosinset !== undefined && { "aria-posinset": injectedProps.ariaPosinset }), onFocusIn: this._onfocusin, onKeyUp: this._onkeyup, onKeyDown: this._onkeydown, onClick: this._onclick, children: listItemContent.call(this) }));
    }
    function defaultListItemContent() {
        return Input.jsx("div", { part: "content", id: `${this._id}-content`, class: "ui5-li-content", children: Input.jsx("div", { class: "ui5-li-text-wrapper", children: Input.jsx("span", { part: "title", class: "ui5-li-title", children: Input.jsx("slot", {}) }) }) });
    }

    /**
     * Create hex string and pad to length with zeros.
     * @example
     * sap.ui.require(["sap/base/strings/toHex"], function(toHex){
     *      toHex(10, 2); // "0a"
     *      toHex(16, 2); // "10"
     * });
     *
     * @function
     * @since 1.58
     * @private
     * @alias module:sap/base/strings/toHex
     * @param {int} iChar UTF-16 character code
     * @param {int} [iLength=0] number of padded zeros
     * @returns {string} padded hex representation of the given character code
     */ /*!
         * OpenUI5
         * (c) Copyright 2026 SAP SE or an SAP affiliate company.
         * Licensed under the Apache License, Version 2.0 - see LICENSE.txt.
         */
    /*
     * IMPORTANT: This is a private module, its API must not be used and is subject to change.
     * Code other than the OpenUI5 libraries must not introduce dependencies to this module.
     */

    var fnToHex = function (iChar, iLength) {
      var sHex = iChar.toString(16);
      return sHex;
    };

    /*!
     * OpenUI5
     * (c) Copyright 2026 SAP SE or an SAP affiliate company.
     * Licensed under the Apache License, Version 2.0 - see LICENSE.txt.
     */
    /* eslint-disable no-control-regex -- special characters are really needed here! */
    /**
     * RegExp and escape function for HTML escaping
     */
    var rHtml = /[\x00-\x2b\x2f\x3a-\x40\x5b-\x5e\x60\x7b-\xff\u2028\u2029]/g,
      rHtmlReplace = /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f-\x9f]/,
      mHtmlLookup = {
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        "\"": "&quot;"
      };
    /* eslint-enable no-control-regex */

    var fnHtml = function (sChar) {
      var sEncoded = mHtmlLookup[sChar];
      if (!sEncoded) {
        if (rHtmlReplace.test(sChar)) {
          sEncoded = "&#xfffd;";
        } else {
          sEncoded = "&#x" + fnToHex(sChar.charCodeAt(0)) + ";";
        }
        mHtmlLookup[sChar] = sEncoded;
      }
      return sEncoded;
    };

    /*
     * Encoding according to the Secure Programming Guide
     * <SAPWIKI>/wiki/display/NWCUIAMSIM/XSS+Secure+Programming+Guide
     */

    /**
     * Encode the string for inclusion into XML content/attribute.
     *
     * @function
     * @since 1.58
     * @alias module:sap/base/security/encodeXML
     * @param {string} sString The string to be escaped
     * @returns {string} The encoded string
     * @SecValidate {0|return|XSS} validates the given string for XML contexts
     * @public
     */
    var fnEncodeXML = function (sString) {
      return sString.replace(rHtml, fnHtml);
    };

    function p(n){const r=[],o=[];let t=0;return Array.from(n).forEach(i=>{const s=i.toLowerCase(),e=t+i.length;Array.from({length:s.length}).forEach(()=>{r.push(t),o.push(e);}),t=e;}),{originalStart:r,originalEnd:o}}const w=(n,r,o)=>{n=n||"",r=r||"";const t=n.toLowerCase(),i=r.toLowerCase(),s=i.length;let e=t.indexOf(i);if(!s||e===-1)return fnEncodeXML(n);const g=p(n);let a="",c=0;for(;e>-1;){const d=g.originalStart[e],u=g.originalEnd[e+s-1],f="<b>",h="</b>";a+=`${fnEncodeXML(n.slice(c,d))}${f}${fnEncodeXML(n.slice(d,u))}${h}`,c=u,e=t.indexOf(i,e+s);}return a+=fnEncodeXML(n.slice(c)),a};

    function SuggestionItemTemplate() {
        return [ListItemBaseTemplate.call(this, { listItemContent: listItemContent$2 }, { role: "option" })];
    }
    function listItemContent$2() {
        const text = this.text ?? "";
        const highlightedMarkup = this.markupText ? w(text, this.markupText) : undefined;
        return Input.jsx("div", { part: "content", id: "content", class: "ui5-li-content", children: Input.jsxs("div", { class: "ui5-li-text-wrapper", children: [highlightedMarkup
                        ? Input.jsx("span", { part: "title", className: "ui5-li-title", dangerouslySetInnerHTML: { __html: highlightedMarkup } })
                        : Input.jsx("span", { part: "title", className: "ui5-li-title", children: text }), this.additionalText &&
                        Input.jsx("span", { part: "additional-text", class: "ui5-li-additional-text", children: this.additionalText })] }) });
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var styles$1 = `:host([ui5-suggestion-item]){height:auto;min-height:var(--_ui5_list_item_base_height)}:host([ui5-suggestion-item]) .ui5-li-root{min-height:var(--_ui5_list_item_base_height)}:host([ui5-suggestion-item]) .ui5-li-content{padding-bottom:.5rem;padding-top:.5rem;box-sizing:border-box}
`;

    var __decorate$f = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    /**
     * @class
     * The `ui5-suggestion-item` represents the suggestion item of the `ui5-input`.
     * @constructor
     * @extends ListItemBase
     * @abstract
     * @implements { IInputSuggestionItemSelectable }
     * @public
     */
    let SuggestionItem = class SuggestionItem extends ListItemBase$1 {
        constructor() {
            super(...arguments);
            /**
             * Defines the markup text that will be displayed as suggestion.
             * Used for highlighting the matching parts of the text.
             *
             * @since 2.0.0
             * @private
             */
            this.markupText = "";
        }
        onEnterDOM() {
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
        }
        get _effectiveTabIndex() {
            return -1;
        }
    };
    __decorate$f([
        webcomponentsBase.s()
    ], SuggestionItem.prototype, "text", void 0);
    __decorate$f([
        webcomponentsBase.s()
    ], SuggestionItem.prototype, "additionalText", void 0);
    __decorate$f([
        webcomponentsBase.s({ noAttribute: true })
    ], SuggestionItem.prototype, "markupText", void 0);
    SuggestionItem = __decorate$f([
        webcomponentsBase.m({
            tag: "ui5-suggestion-item",
            template: SuggestionItemTemplate,
            styles: [ListItemBase$1.styles, styles$1],
        })
    ], SuggestionItem);
    SuggestionItem.define();

    function i(t,o,n,m,r={}){const a=webcomponentsBase.D$1.getDraggedElement(),e={targetReference:null,placement:null};if(!a&&!r?.crossDnD)return e;const s=n.placements;return e.targetReference=t.target,s.some(l=>{const c=r.originalEvent?{originalEvent:t}:{};return o.fireDecoratorEvent("move-over",{...c,source:{element:a},destination:{element:m,placement:l}})?false:(t.preventDefault(),e.targetReference=n.element,e.placement=l,true)})||(e.targetReference=null),e}

    function m(t,r,o,a,n={}){t.preventDefault();const e=webcomponentsBase.D$1.getDraggedElement();if(!e&&n?.crossDnD)return;const i=n.originalEvent?{originalEvent:t}:{};r.fireDecoratorEvent("move",{...i,source:{element:e},destination:{element:o,placement:a}}),e?.focus();}

    var r=(f=>(f.On="On",f.Before="Before",f.After="After",f))(r||{});

    var a=(l=>(l.Vertical="Vertical",l.Horizontal="Horizontal",l))(a||{});

    const A=(e,t,r$1,a)=>{const o=Math.abs(e-t),m=Math.abs(e-r$1),s=Math.abs(e-a),c=Math.min(o,m,s);let l=[];switch(c){case o:l=[r.Before];break;case m:l=[r.On,o<s?r.Before:r.After];break;case s:l=[r.After];break}return l},L=(e,t,r)=>{let a$1=Number.POSITIVE_INFINITY,o=null;for(let f=0;f<e.length;f++){const h=e[f],{left:p,width:w,top:B,height:H}=h.getBoundingClientRect();let u;r===a.Vertical?u=B+H/2:u=p+w/2;const M=Math.abs(t-u);M<a$1&&(a$1=M,o=h);}if(!o)return null;const{width:m,height:s,left:c,right:l,top:b,bottom:d}=o.getBoundingClientRect();let i;return r===a.Vertical?i=A(t,b,b+s/2,d):i=A(t,c,c+m/2,l),{element:o,placements:i}},T=(e,t)=>(t--,t<0?[]:[{element:e[t],placement:r.Before}]),y=(e,t)=>(t++,t>=e.length?[]:[{element:e[t],placement:r.After}]),E={ArrowLeft:T,ArrowUp:T,ArrowRight:y,ArrowDown:y,Home:(e,t)=>e.slice(0,t).map(r$1=>({element:r$1,placement:r.Before})),End:(e,t)=>e.slice(t+1,e.length).reverse().map(r$1=>({element:r$1,placement:r.After}))},k=(e,t,r)=>P(r.key)?E[r.key](e,e.indexOf(t)):[],P=e=>e in E;

    class DragAndDropHandler {
        constructor(component, config) {
            this.component = component;
            this.config = {
                orientation: a.Vertical,
                clientCoordinate: "clientY",
                ...config,
            };
        }
        ondragenter(e) {
            e.preventDefault();
        }
        ondragleave(e) {
            if (e.relatedTarget instanceof Node && this.component.shadowRoot?.contains(e.relatedTarget)) {
                return;
            }
            const dropIndicator = this.config.getDropIndicator();
            if (dropIndicator) {
                dropIndicator.targetReference = null;
            }
        }
        ondragover(e) {
            if (!this._validateDragOver(e)) {
                return;
            }
            const draggedElement = webcomponentsBase.D$1.getDraggedElement();
            const dropIndicator = this.config.getDropIndicator();
            const closestPosition = this._findClosestPosition(e);
            if (!closestPosition) {
                dropIndicator.targetReference = null;
                return;
            }
            const targetElement = this._transformTargetElement(closestPosition.element);
            if (!this._isValidDragTarget(draggedElement, targetElement)) {
                dropIndicator.targetReference = null;
                return;
            }
            // Filter placements if needed (e.g., ListItemGroup filtering out MovePlacement.On)
            const placements = this._filterPlacements(closestPosition.placements, draggedElement, targetElement);
            const settings = this.config.useOriginalEvent ? { originalEvent: true } : {};
            const { targetReference, placement } = i(e, this.component, {
                element: targetElement,
                placements,
            }, targetElement, settings);
            dropIndicator.targetReference = targetReference;
            dropIndicator.placement = placement;
        }
        ondrop(e) {
            const dropIndicator = this.config.getDropIndicator();
            if (!dropIndicator?.targetReference || !dropIndicator?.placement) {
                e.preventDefault();
                return;
            }
            const settings = this.config.useOriginalEvent ? { originalEvent: true } : {};
            m(e, this.component, dropIndicator.targetReference, dropIndicator.placement, settings);
            dropIndicator.targetReference = null;
        }
        _validateDragOver(e) {
            if (!(e.target instanceof HTMLElement)) {
                return false;
            }
            const draggedElement = webcomponentsBase.D$1.getDraggedElement();
            const dropIndicator = this.config.getDropIndicator();
            return !!(draggedElement && dropIndicator);
        }
        _findClosestPosition(e) {
            const items = this.config.getItems();
            const coordinate = this.config.clientCoordinate === "clientX" ? e.clientX : e.clientY;
            return L(items, coordinate, this.config.orientation);
        }
        _transformTargetElement(element) {
            if (this.config.transformElement) {
                return this.config.transformElement(element);
            }
            return element;
        }
        _isValidDragTarget(draggedElement, targetElement) {
            if (this.config.validateDraggedElement) {
                return this.config.validateDraggedElement(draggedElement, targetElement);
            }
            return true;
        }
        _filterPlacements(placements, draggedElement, targetElement) {
            if (this.config.filterPlacements) {
                return this.config.filterPlacements(placements, draggedElement, targetElement);
            }
            return placements;
        }
    }

    var __decorate$e = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    /**
     * @class
     *
     * ### Overview
     *
     * `ListItemGroupBase` is the abstract base for grouping components. It provides the minimal
     * "group" contract shared by `ui5-li-group` and `ui5-option-group`: a header text, the default
     * items slot, and the plumbing the internal `ui5-list` relies on to flatten grouped items.
     *
     * Concrete group components extend this class and add only the public API that is relevant to them.
     * @constructor
     * @abstract
     * @extends UI5Element
     * @public
     * @since 2.27.0
     */
    let ListItemGroupBase = class ListItemGroupBase extends webcomponentsBase.b {
        get groupHeaderItem() {
            return this.shadowRoot.querySelector("[ui5-li-group-header]");
        }
        get isListItemGroup() {
            return true;
        }
    };
    __decorate$e([
        webcomponentsBase.s()
    ], ListItemGroupBase.prototype, "headerText", void 0);
    __decorate$e([
        webcomponentsBase.d({
            "default": true,
            invalidateOnChildChange: true,
            type: HTMLElement,
        })
    ], ListItemGroupBase.prototype, "items", void 0);
    ListItemGroupBase = __decorate$e([
        webcomponentsBase.m({
            renderer: Input.y,
        })
    ], ListItemGroupBase);
    var ListItemGroupBase$1 = ListItemGroupBase;
    const isInstanceOfListItemGroup = webcomponentsBase.r("isListItemGroup");

    /**
     * Different types of wrapping.
     * @public
     */
    var WrappingType;
    (function (WrappingType) {
        /**
         * The text will be truncated with an ellipsis.
         * @public
         */
        WrappingType["None"] = "None";
        /**
         * The text will wrap. The words will not be broken based on hyphenation.
         * @public
         */
        WrappingType["Normal"] = "Normal";
    })(WrappingType || (WrappingType = {}));
    var WrappingType$1 = WrappingType;

    function ListItemGroupHeaderTemplate() {
        return (Input.jsxs("div", { part: "native-li", role: this.effectiveAccRole, tabindex: this.forcedTabIndex ? parseInt(this.forcedTabIndex) : undefined, class: {
                "ui5-ghli-root": true,
                ...this.classes.main,
            }, "aria-label": this.ariaLabelText, "aria-roledescription": this.groupHeaderText, onFocusIn: this._onfocusin, onKeyDown: this._onkeydown, children: [Input.jsx("div", { id: `${this._id}-content`, class: "ui5-li-content", children: renderTitle.call(this) }), this.hasSubItems && Input.jsx("slot", { name: "subItems" })] }));
    }
    function renderTitle() {
        if (this.wrappingType === WrappingType$1.Normal) {
            return this.expandableTextTemplate?.call(this, {
                className: "ui5-ghli-title",
                text: this._textContent,
                maxCharacters: this._maxCharacters,
                part: "title",
            });
        }
        return (Input.jsx("span", { part: "title", class: "ui5-ghli-title", children: Input.jsx("slot", {}) }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var ListItemGroupHeaderCss = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host{height:var(--_ui5_group_header_list_item_height);background:var(--ui5-group-header-listitem-background-color);color:var(--sapList_TableGroupHeaderTextColor)}:host([wrapping-type="Normal"]){height:auto}:host([has-border]){border-bottom:var(--sapList_BorderWidth) solid var(--sapList_GroupHeaderBorderColor)}:host([actionable]:not([disabled])){cursor:default}.ui5-li-root.ui5-ghli-root{padding-top:.5rem;color:currentColor;font-size:var(--sapFontHeader6Size);font-weight:400;line-height:2rem;margin:0}.ui5-ghli-title{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-weight:700;font-family:var(--sapFontHeaderFamily)}.ui5-li-content{width:100%}
`;

    /**
     * ListItem accessible roles.
     * @public
     * @since 2.0.0
     */
    var ListItemAccessibleRole;
    (function (ListItemAccessibleRole) {
        /**
         * Represents the ARIA role "listitem". (by default)
         * @public
         */
        ListItemAccessibleRole["ListItem"] = "ListItem";
        /**
         * Represents the ARIA role "menuitem".
         * @public
         */
        ListItemAccessibleRole["MenuItem"] = "MenuItem";
        /**
         * Represents the ARIA role "treeitem".
         * @public
         */
        ListItemAccessibleRole["TreeItem"] = "TreeItem";
        /**
         * Represents the ARIA role "option".
         * @public
         */
        ListItemAccessibleRole["Option"] = "Option";
        /**
         * Represents the ARIA role "none".
         * @public
         */
        ListItemAccessibleRole["None"] = "None";
    })(ListItemAccessibleRole || (ListItemAccessibleRole = {}));
    var ListItemAccessibleRole$1 = ListItemAccessibleRole;

    var __decorate$d = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var ListItemGroupHeader_1;
    /**
     * Maximum number of characters to display for small screens (Size S)
     * @private
     */
    const MAX_CHARACTERS_SIZE_S = 100;
    /**
     * Maximum number of characters to display for medium and larger screens (Size M and above)
     * @private
     */
    const MAX_CHARACTERS_SIZE_M = 300;
    /**
     * @class
     * The `ui5-li-group-header` is a special list item, used only to separate other list items into logical groups.
     * @slot {Node[]} default - Defines the text of the component.
     *
     * **Note:** Although this slot accepts HTML Elements, it is strongly recommended that you only use text in order to preserve the intended design.
     * @constructor
     * @extends ListItemBase
     * @private
     */
    let ListItemGroupHeader = ListItemGroupHeader_1 = class ListItemGroupHeader extends ListItemBase$1 {
        constructor() {
            super(...arguments);
            this.accessibleRole = ListItemAccessibleRole$1.ListItem;
            /**
             * Defines if the text of the component should wrap when it's too long.
             * When set to "Normal", the content (title, description) will be wrapped
             * using the `ui5-expandable-text` component.<br/>
             *
             * The text can wrap up to 100 characters on small screens (size S) and
             * up to 300 characters on larger screens (size M and above). When text exceeds
             * these limits, it truncates with an ellipsis followed by a text expansion trigger.
             *
             * Available options are:
             * - `None` (default) - The text will truncate with an ellipsis.
             * - `Normal` - The text will wrap (without truncation).
             *
             * @default "None"
             * @public
             * @since 2.15.0
             */
            this.wrappingType = "None";
            /**
             * Defines the current media query size.
             * @default "S"
             * @private
             */
            this.mediaRange = "S";
        }
        get effectiveAccRole() {
            return Input.n(this.accessibleRole);
        }
        get groupItem() {
            return true;
        }
        get _pressable() {
            return false;
        }
        get groupHeaderText() {
            return ListItemGroupHeader_1.i18nBundle.getText(Input.GROUP_HEADER_TEXT);
        }
        get defaultSlotText() {
            return this.textContent;
        }
        get ariaLabelText() {
            return [this.textContent, this.accessibleName].filter(Boolean).join(" ");
        }
        get hasSubItems() {
            return this.subItems.length > 0;
        }
        onBeforeRendering() {
            super.onBeforeRendering();
            // Only load ExpandableText if "Normal" wrapping is used
            if (this.wrappingType === "Normal") {
                // If feature is already loaded (preloaded by the user via importing ListItemGroupHeaderExpandableText.js), the template is already available
                if (ListItemGroupHeader_1.ExpandableTextTemplate) {
                    this.expandableTextTemplate = ListItemGroupHeader_1.ExpandableTextTemplate;
                    // If feature is not preloaded, load the template dynamically
                }
                else {
                    new Promise(function (resolve, reject) { require(['demo/util/app/thirdparty/_dynamics/ListItemStandardExpandableTextTemplate'], resolve, reject); }).then(module => {
                        this.expandableTextTemplate = module.default;
                    });
                }
            }
        }
        /**
         * Determines the maximum characters to display based on the current media range.
         * - Size S: 100 characters
         * - Size M and larger: 300 characters
         * @private
         */
        get _maxCharacters() {
            return this.mediaRange === "S" ? MAX_CHARACTERS_SIZE_S : MAX_CHARACTERS_SIZE_M;
        }
        /**
         * Returns the content text, either from text property or from the default slot
         * @private
         */
        get _textContent() {
            return this.defaultSlotText || this.groupHeaderText || "";
        }
    };
    __decorate$d([
        webcomponentsBase.s()
    ], ListItemGroupHeader.prototype, "accessibleName", void 0);
    __decorate$d([
        webcomponentsBase.s()
    ], ListItemGroupHeader.prototype, "accessibleRole", void 0);
    __decorate$d([
        webcomponentsBase.s()
    ], ListItemGroupHeader.prototype, "wrappingType", void 0);
    __decorate$d([
        webcomponentsBase.s()
    ], ListItemGroupHeader.prototype, "mediaRange", void 0);
    __decorate$d([
        webcomponentsBase.s({ noAttribute: true })
    ], ListItemGroupHeader.prototype, "expandableTextTemplate", void 0);
    __decorate$d([
        webcomponentsBase.d()
    ], ListItemGroupHeader.prototype, "subItems", void 0);
    __decorate$d([
        Input.i("@ui5/webcomponents")
    ], ListItemGroupHeader, "i18nBundle", void 0);
    ListItemGroupHeader = ListItemGroupHeader_1 = __decorate$d([
        webcomponentsBase.m({
            tag: "ui5-li-group-header",
            languageAware: true,
            template: ListItemGroupHeaderTemplate,
            styles: [ListItemBase$1.styles, ListItemGroupHeaderCss],
        })
    ], ListItemGroupHeader);
    ListItemGroupHeader.define();
    var ListItemGroupHeader$1 = ListItemGroupHeader;

    function DropIndicatorTemplate() {
        return Input.jsx("div", { class: {
                "ui5-di-rect": this.placement === r.On,
                "ui5-di-needle": this.placement !== r.On,
            } });
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var DropIndicatorCss = `:host{position:absolute;pointer-events:none;z-index:99}:host([orientation="Vertical"]) .ui5-di-needle{width:.125rem;height:100%;inset-block:0;background:var(--sapContent_DragAndDropActiveColor)}:host([orientation="Vertical"]){margin-left:-.0625rem}:host([orientation="Horizontal"]) .ui5-di-needle{height:.125rem;width:100%;inset-inline:0;background:var(--sapContent_DragAndDropActiveColor)}:host([orientation="Horizontal"]){margin-top:-.0625rem}:host([orientation="Horizontal"][placement="Before"][first]){margin-top:.3125rem}:host([orientation="Horizontal"][placement="After"][last]){margin-top:-.3125rem}:host([orientation="Vertical"]) .ui5-di-needle:before{left:-.1875rem;content:"";position:absolute;width:.25rem;height:.25rem;border-radius:.25rem;border:.125rem solid var(--sapContent_DragAndDropActiveColor);background-color:#fff;pointer-events:none}:host([orientation="Horizontal"]) .ui5-di-needle:before{top:-.1875rem;content:"";position:absolute;width:.25rem;height:.25rem;border-radius:.25rem;border:.125rem solid var(--sapContent_DragAndDropActiveColor);background-color:#fff;pointer-events:none}:host .ui5-di-rect{border:.125rem solid var(--sapContent_DragAndDropActiveColor);position:absolute;inset:0}:host .ui5-di-rect:before{content:" ";position:absolute;inset:0;background:var(--sapContent_DragAndDropActiveColor);opacity:.05}
`;

    var __decorate$c = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    /**
     * @class
     *
     * ### Overview
     *
     * ### Usage
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/DropIndicator.js";`
     *
     * @constructor
     * @extends UI5Element
     * @private
     */
    let DropIndicator = class DropIndicator extends webcomponentsBase.b {
        get _positionProperty() {
            if (this.orientation === a.Vertical) {
                return "left";
            }
            return "top";
        }
        constructor() {
            super();
            /**
             * Element where the drop indicator will be shown.
             *
             * @public
             * @default null
             */
            this.targetReference = null;
            /**
             * Owner of the indicator and the target.
             * @public
             * @default null
             */
            this.ownerReference = null;
            /**
             * Placement of the indicator relative to the target.
             *
             * @default "Before"
             * @public
             */
            this.placement = "Before";
            /**
             * Orientation of the indicator.
             *
             * @default "Vertical"
             * @public
             */
            this.orientation = "Vertical";
        }
        onAfterRendering() {
            if (!this.targetReference || !this.ownerReference) {
                Object.assign(this.style, {
                    display: "none",
                });
                return;
            }
            const { left, width, right, top, bottom, height, } = this.targetReference.getBoundingClientRect();
            const { top: containerTop, height: containerHeight, } = this.ownerReference.getBoundingClientRect();
            const style = {
                display: "",
                [this._positionProperty]: "",
                width: "",
                height: "",
            };
            let position = 0;
            let isLast = false;
            let isFirst = false;
            if (this.orientation === a.Vertical) {
                switch (this.placement) {
                    case r.Before:
                        position = left;
                        break;
                    case r.On:
                        style.width = `${width}px`;
                        position = left;
                        break;
                    case r.After:
                        position = right;
                        break;
                }
                style.height = `${height}px`;
            }
            if (this.orientation === a.Horizontal) {
                switch (this.placement) {
                    case r.Before:
                        position = top;
                        break;
                    case r.On:
                        style.height = `${height}px`;
                        position = top;
                        break;
                    case r.After:
                        position = bottom;
                        break;
                }
                style.width = `${width}px`;
                position -= containerTop;
                if (position <= 0) {
                    isFirst = true;
                }
                if (position >= containerHeight) {
                    isLast = true;
                }
            }
            style[this._positionProperty] = `${position}px`;
            this.toggleAttribute("first", isFirst);
            this.toggleAttribute("last", isLast);
            Object.assign(this.style, style);
        }
    };
    __decorate$c([
        webcomponentsBase.s({ type: Object })
    ], DropIndicator.prototype, "targetReference", void 0);
    __decorate$c([
        webcomponentsBase.s({ type: Object })
    ], DropIndicator.prototype, "ownerReference", void 0);
    __decorate$c([
        webcomponentsBase.s()
    ], DropIndicator.prototype, "placement", void 0);
    __decorate$c([
        webcomponentsBase.s()
    ], DropIndicator.prototype, "orientation", void 0);
    DropIndicator = __decorate$c([
        webcomponentsBase.m({
            tag: "ui5-drop-indicator",
            renderer: Input.y,
            styles: DropIndicatorCss,
            template: DropIndicatorTemplate,
        })
    ], DropIndicator);
    DropIndicator.define();
    var DropIndicator$1 = DropIndicator;

    function ListItemGroupTemplate$1() {
        return (Input.jsxs(Input.Fragment, { children: [this.hasHeader &&
                    Input.jsxs(ListItemGroupHeader$1, { wrappingType: this.wrappingType, focused: this.focused, part: "header", exportparts: "title", accessibleRole: ListItemAccessibleRole$1.ListItem, children: [this.hasFormattedHeader ? Input.jsx("slot", { name: "header" }) : this.headerText, Input.jsx("div", { role: "list", slot: "subItems", "aria-owns": `${this._id}-content`, "aria-label": this.headerText })] }), Input.jsxs("div", { class: "ui5-group-li-root", onDragEnter: this._ondragenter, onDragOver: this._ondragover, onDrop: this._ondrop, onDragLeave: this._ondragleave, id: `${this._id}-content`, children: [Input.jsx("slot", {}), Input.jsx(DropIndicator$1, { orientation: "Horizontal", ownerReference: this })] })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var ListItemGroupCss = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host{height:var(--_ui5_group_header_list_item_height);background:var(--ui5-group-header-listitem-background-color);color:var(--sapList_TableGroupHeaderTextColor)}.ui5-group-li-root{width:100%;height:100%;position:relative;box-sizing:border-box;padding:0;margin:0;list-style-type:none}
`;

    var __decorate$b = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    /**
     * @class
     * ### Overview
     * The `ui5-li-group` is a special list item, used only to create groups of list items.
     *
     * This is the item to use inside a `ui5-list`.
     *
     * ### ES6 Module Import
     * `import "@ui5/webcomponents/dist/ListItemGroup.js";`
     * @csspart header - Used to style the header item of the group
     * @csspart title - Used to style the title of the group header
     * @constructor
     * @extends ListItemGroupBase
     * @public
     * @since 2.0.0
     */
    let ListItemGroup = class ListItemGroup extends ListItemGroupBase$1 {
        constructor() {
            super();
            /**
             * Defines if the text of the component should wrap when it's too long.
             * When set to "Normal", the content (title, description) will be wrapped
             * using the `ui5-expandable-text` component.<br/>
             *
             * The text can wrap up to 100 characters on small screens (size S) and
             * up to 300 characters on larger screens (size M and above). When text exceeds
             * these limits, it truncates with an ellipsis followed by a text expansion trigger.
             *
             * Available options are:
             * - `None` (default) - The text will truncate with an ellipsis.
             * - `Normal` - The text will wrap (without truncation).
             *
             * @default "None"
             * @public
             * @since 2.15.0
             */
            this.wrappingType = "None";
            /**
             * Indicates whether the header is focused
             * @private
             */
            this.focused = false;
            // Initialize the DragAndDropHandler with the necessary configurations
            // The handler will manage the drag and drop operations for the list items.
            this._dragAndDropHandler = new DragAndDropHandler(this, {
                getItems: () => this.items,
                getDropIndicator: () => this.dropIndicatorDOM,
                filterPlacements: this._filterPlacements.bind(this),
            });
        }
        get hasHeader() {
            return !!this.headerText || this.hasFormattedHeader;
        }
        get hasFormattedHeader() {
            return !!this.header.length;
        }
        get dropIndicatorDOM() {
            return this.shadowRoot.querySelector("[ui5-drop-indicator]");
        }
        _ondragenter(e) {
            this._dragAndDropHandler.ondragenter(e);
        }
        _ondragleave(e) {
            this._dragAndDropHandler.ondragleave(e);
        }
        _ondragover(e) {
            this._dragAndDropHandler.ondragover(e);
        }
        _ondrop(e) {
            this._dragAndDropHandler.ondrop(e);
        }
        _filterPlacements(placements, draggedElement, targetElement) {
            // Filter out MovePlacement.On when dragged element is the same as target
            if (targetElement === draggedElement) {
                return placements.filter(placement => placement !== r.On);
            }
            return placements;
        }
        getFocusDomRef() {
            return this.groupHeaderItem || this.items.at(0);
        }
        getGroupHeaderWrapping() { return WrappingType$1.None; }
    };
    __decorate$b([
        webcomponentsBase.s()
    ], ListItemGroup.prototype, "headerAccessibleName", void 0);
    __decorate$b([
        webcomponentsBase.s()
    ], ListItemGroup.prototype, "wrappingType", void 0);
    __decorate$b([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemGroup.prototype, "focused", void 0);
    __decorate$b([
        webcomponentsBase.d()
    ], ListItemGroup.prototype, "header", void 0);
    ListItemGroup = __decorate$b([
        webcomponentsBase.m({
            tag: "ui5-li-group",
            renderer: Input.y,
            languageAware: true,
            template: ListItemGroupTemplate$1,
            styles: [ListItemGroupCss],
        })
        /**
         * Fired when a movable list item is moved over a potential drop target during a dragging operation.
         *
         * If the new position is valid, prevent the default action of the event using `preventDefault()`.
         * @param {object} source Contains information about the moved element under `element` property.
         * @param {object} destination Contains information about the destination of the moved element. Has `element` and `placement` properties.
         * @public
         * @since 2.1.0
         */
        ,
        Input.l("move-over", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired when a movable list item is dropped onto a drop target.
         *
         * **Note:** `move` event is fired only if there was a preceding `move-over` with prevented default action.
         * @param {object} source Contains information about the moved element under `element` property.
         * @param {object} destination Contains information about the destination of the moved element. Has `element` and `placement` properties.
         * @public
         * @since 2.1.0
         */
        ,
        Input.l("move", {
            bubbles: true,
        })
    ], ListItemGroup);
    ListItemGroup.define();
    var ListItemGroup$1 = ListItemGroup;

    function ListItemGroupTemplate(hooks) {
        const items = hooks?.items || defaultItems;
        return (Input.jsxs("ul", { role: "group", class: "ui5-group-li-root", onDragEnter: this._ondragenter, onDragOver: this._ondragover, onDrop: this._ondrop, onDragLeave: this._ondragleave, children: [this.hasHeader &&
                    Input.jsx(ListItemGroupHeader$1, { focused: this.focused, part: "header", exportparts: "title", accessibleRole: "Group", wrappingType: this.getGroupHeaderWrapping(), children: this.hasFormattedHeader ? Input.jsx("slot", { name: "header" }) : this.headerText }), items.call(this), Input.jsx(DropIndicator$1, { orientation: "Horizontal", ownerReference: this })] }));
    }
    function defaultItems() {
        return Input.jsx("slot", {});
    }

    var __decorate$a = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    /**
     * @class
     * The `ui5-suggestion-item-group` is type of suggestion item,
     * that can be used to split the `ui5-input` suggestions into groups.
     * @constructor
     * @extends ListItemGroup
     * @public
     * @since 2.0.0
     * @csspart header - Used to style the header item of the group
     * @csspart title - Used to style the title of the group header
     */
    let SuggestionItemGroup = class SuggestionItemGroup extends ListItemGroup$1 {
    };
    __decorate$a([
        webcomponentsBase.d({
            "default": true,
            invalidateOnChildChange: true,
            type: HTMLElement,
        })
    ], SuggestionItemGroup.prototype, "items", void 0);
    SuggestionItemGroup = __decorate$a([
        webcomponentsBase.m({
            tag: "ui5-suggestion-item-group",
            template: ListItemGroupTemplate,
        })
    ], SuggestionItemGroup);
    SuggestionItemGroup.define();

    const t$1=e=>{let o=e;return e.shadowRoot&&e.shadowRoot.activeElement&&(o=e.shadowRoot.activeElement),o};

    let e=null;const u=(t,o)=>{e&&clearTimeout(e),e=setTimeout(()=>{e=null,t();},o);};

    const n=e=>{const t=e.getBoundingClientRect();return t.top>=0&&t.left>=0&&t.bottom<=(window.innerHeight||document.documentElement.clientHeight)&&t.right<=(window.innerWidth||document.documentElement.clientWidth)};

    /**
     * Different list selection modes.
     * @public
     */
    var ListSelectionMode;
    (function (ListSelectionMode) {
        /**
         * Default mode (no selection).
         * @public
         */
        ListSelectionMode["None"] = "None";
        /**
         * Right-positioned single selection mode (only one list item can be selected).
         * @public
         */
        ListSelectionMode["Single"] = "Single";
        /**
         * Left-positioned single selection mode (only one list item can be selected).
         * @public
         */
        ListSelectionMode["SingleStart"] = "SingleStart";
        /**
         * Selected item is highlighted but no selection element is visible
         * (only one list item can be selected).
         * @public
         */
        ListSelectionMode["SingleEnd"] = "SingleEnd";
        /**
         * Selected item is highlighted and selection is changed upon arrow navigation
         * (only one list item can be selected - this is always the focused item).
         * @public
         */
        ListSelectionMode["SingleAuto"] = "SingleAuto";
        /**
         * Multi selection mode (more than one list item can be selected).
         * @public
         */
        ListSelectionMode["Multiple"] = "Multiple";
        /**
         * Delete mode (only one list item can be deleted via provided delete button)
         * @public
         */
        ListSelectionMode["Delete"] = "Delete";
    })(ListSelectionMode || (ListSelectionMode = {}));

    /**
     * Different list growing modes.
     * @public
     */
    var ListGrowingMode;
    (function (ListGrowingMode) {
        /**
         * Component's "load-more" is fired upon pressing a "More" button.
         * at the bottom.
         * @public
         */
        ListGrowingMode["Button"] = "Button";
        /**
         * Component's "load-more" is fired upon scroll.
         * @public
         */
        ListGrowingMode["Scroll"] = "Scroll";
        /**
         * Component's growing is not enabled.
         * @public
         */
        ListGrowingMode["None"] = "None";
    })(ListGrowingMode || (ListGrowingMode = {}));

    /**
     * List accessible roles.
     * @public
     * @since 2.0.0
     */
    var ListAccessibleRole;
    (function (ListAccessibleRole) {
        /**
         * Represents the ARIA role "list". (by default)
         * @public
         */
        ListAccessibleRole["List"] = "List";
        /**
         * Represents the ARIA role "menu".
         * @public
         */
        ListAccessibleRole["Menu"] = "Menu";
        /**
         * Represents the ARIA role "tree".
         * @public
         */
        ListAccessibleRole["Tree"] = "Tree";
        /**
         * Represents the ARIA role "listbox".
         * @public
         */
        ListAccessibleRole["ListBox"] = "ListBox";
    })(ListAccessibleRole || (ListAccessibleRole = {}));

    /**
     * Different types of list items separators.
     * @public
     * @since 2.0.0
     */
    var ListSeparator;
    (function (ListSeparator) {
        /**
         * Separators between the items including the last and the first one.
         * @public
         */
        ListSeparator["All"] = "All";
        /**
         * Separators between the items.
         * Note: This enumeration depends on the theme.
         * @public
         */
        ListSeparator["Inner"] = "Inner";
        /**
         * No item separators.
         * @public
         */
        ListSeparator["None"] = "None";
    })(ListSeparator || (ListSeparator = {}));

    const t=r=>Array.from(r).filter(e=>e.nodeType!==Node.COMMENT_NODE&&(e.nodeType!==Node.TEXT_NODE||(e.nodeValue||"").trim().length!==0)).length>0;

    /**
     * Different BusyIndicator text placements.
     *
     * @public
     */
    var BusyIndicatorTextPlacement;
    (function (BusyIndicatorTextPlacement) {
        /**
         * The text will be displayed on top of the busy indicator.
         * @public
         */
        BusyIndicatorTextPlacement["Top"] = "Top";
        /**
         * The text will be displayed at the bottom of the busy indicator.
         * @public
         */
        BusyIndicatorTextPlacement["Bottom"] = "Bottom";
    })(BusyIndicatorTextPlacement || (BusyIndicatorTextPlacement = {}));
    var BusyIndicatorTextPlacement$1 = BusyIndicatorTextPlacement;

    function LabelTemplate() {
        return (Input.jsxs("label", { class: "ui5-label-root", onClick: this._onclick, children: [Input.jsx("span", { class: "ui5-label-text-wrapper", children: Input.jsx("slot", {}) }), Input.jsx("span", { "aria-hidden": "true", class: "ui5-label-required-colon", "data-ui5-colon": this._colonSymbol })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var labelCss = `:host(:not([hidden])){display:inline-flex}:host{max-width:100%;color:var(--sapContent_LabelColor);font-family:var(--sapFontFamily);font-size:var(--sapFontSize);font-weight:400;cursor:text}.ui5-label-root{width:100%;cursor:inherit}:host{white-space:normal}:host([wrapping-type="None"]){white-space:nowrap}:host([wrapping-type="None"]) .ui5-label-root{display:inline-flex}:host([wrapping-type="None"]) .ui5-label-text-wrapper{text-overflow:ellipsis;overflow:hidden;display:inline-block;vertical-align:top;flex:0 1 auto;min-width:0}:host([show-colon]) .ui5-label-required-colon:before{content:attr(data-ui5-colon)}:host([required]) .ui5-label-required-colon:after{content:"*";color:var(--sapField_RequiredColor);font-size:var(--sapFontLargeSize);font-weight:700;position:relative;font-style:normal;vertical-align:middle;line-height:0}.ui5-label-text-wrapper{padding-inline-end:.075rem}:host([required][show-colon]) .ui5-label-required-colon:after{margin-inline-start:.125rem}:host([show-colon]) .ui5-label-required-colon{margin-inline-start:-.05rem;white-space:pre}
`;

    var __decorate$9 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Label_1;
    /**
     * @class
     *
     * ### Overview
     *
     * The `ui5-label` is a component used to represent a label for elements like input, textarea, select.
     * The `for` property of the `ui5-label` must be the same as the id attribute of the related input element.
     * Screen readers read out the label, when the user focuses the labelled control.
     *
     * The `ui5-label` appearance can be influenced by properties,
     * such as `required` and `wrappingType`.
     * The appearance of the Label can be configured in a limited way by using the design property.
     * For a broader choice of designs, you can use custom styles.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Label";`
     * @constructor
     * @extends UI5Element
     * @public
     * @slot {Array<Node>} default - Defines the text of the component.
     *
     * **Note:** Although this slot accepts HTML Elements, it is strongly recommended that you only use text in order to preserve the intended design.
     */
    let Label = Label_1 = class Label extends webcomponentsBase.b {
        constructor() {
            super(...arguments);
            /**
             * Defines whether colon is added to the component text.
             *
             * **Note:** Usually used in forms.
             * @default false
             * @public
             */
            this.showColon = false;
            /**
             * Defines whether an asterisk character is added to the component text.
             *
             * **Note:** Usually indicates that user input (bound with the `for` property) is required.
             * In that case the `required` property of
             * the corresponding input should also be set.
             * @default false
             * @public
             */
            this.required = false;
            /**
             * Defines how the text of a component will be displayed when there is not enough space.
             *
             * **Note:** for option "Normal" the text will wrap and the words will not be broken based on hyphenation.
             * @default "Normal"
             * @public
             */
            this.wrappingType = "Normal";
        }
        _onclick() {
            if (!this.for) {
                return;
            }
            const elementToFocus = this.getRootNode().querySelector(`[id="${this.for}"]`);
            if (elementToFocus) {
                elementToFocus.focus();
            }
        }
        get _colonSymbol() {
            return Label_1.i18nBundle.getText(Input.LABEL_COLON);
        }
    };
    __decorate$9([
        webcomponentsBase.s()
    ], Label.prototype, "for", void 0);
    __decorate$9([
        webcomponentsBase.s({ type: Boolean })
    ], Label.prototype, "showColon", void 0);
    __decorate$9([
        webcomponentsBase.s({ type: Boolean })
    ], Label.prototype, "required", void 0);
    __decorate$9([
        webcomponentsBase.s()
    ], Label.prototype, "wrappingType", void 0);
    __decorate$9([
        Input.i("@ui5/webcomponents")
    ], Label, "i18nBundle", void 0);
    Label = Label_1 = __decorate$9([
        webcomponentsBase.m({
            tag: "ui5-label",
            renderer: Input.y,
            template: LabelTemplate,
            styles: labelCss,
            languageAware: true,
        })
    ], Label);
    Label.define();
    var Label$1 = Label;

    function BusyIndicatorTemplate() {
        return (Input.jsxs("div", { class: "ui5-busy-indicator-root", children: [this._isBusy && (Input.jsxs("div", { class: {
                        "ui5-busy-indicator-busy-area": true,
                        "ui5-busy-indicator-busy-area-over-content": this.hasContent,
                    }, title: this.ariaTitle, tabindex: 0, role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuetext": "Busy", "aria-labelledby": this.labelId, "data-sap-focus-ref": true, children: [this.textPosition.top && BusyIndicatorBusyText.call(this), Input.jsxs("div", { class: "ui5-busy-indicator-circles-wrapper", children: [Input.jsx("div", { class: "ui5-busy-indicator-circle circle-animation-0" }), Input.jsx("div", { class: "ui5-busy-indicator-circle circle-animation-1" }), Input.jsx("div", { class: "ui5-busy-indicator-circle circle-animation-2" })] }), this.textPosition.bottom && BusyIndicatorBusyText.call(this)] })), Input.jsx("slot", {}), this._isBusy && (Input.jsx("span", { "data-ui5-focus-redirect": true, tabindex: 0, role: "none", onFocusIn: this._redirectFocus }))] }));
    }
    function BusyIndicatorBusyText() {
        return (Input.jsx(Input.Fragment, { children: this.text && (Input.jsx(Label$1, { id: `${this._id}-label`, class: "ui5-busy-indicator-text", children: this.text })) }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var busyIndicatorCss = `:host(:not([hidden])){display:inline-block}:host([_is-busy]){color:var(--_ui5_busy_indicator_color)}:host([size="S"]) .ui5-busy-indicator-root{min-width:1.625rem;min-height:.5rem}:host([size="S"][text]:not([text=""])) .ui5-busy-indicator-root{min-height:1.75rem}:host([size="S"]) .ui5-busy-indicator-circle{width:.5rem;height:.5rem}:host([size="S"]) .ui5-busy-indicator-circle:first-child,:host([size="S"]) .ui5-busy-indicator-circle:nth-child(2){margin-inline-end:.0625rem}:host(:not([size])) .ui5-busy-indicator-root,:host([size="M"]) .ui5-busy-indicator-root{min-width:3.375rem;min-height:1rem}:host([size="M"]) .ui5-busy-indicator-circle:first-child,:host([size="M"]) .ui5-busy-indicator-circle:nth-child(2){margin-inline-end:.1875rem}:host(:not([size])[text]:not([text=""])) .ui5-busy-indicator-root,:host([size="M"][text]:not([text=""])) .ui5-busy-indicator-root{min-height:2.25rem}:host(:not([size])) .ui5-busy-indicator-circle,:host([size="M"]) .ui5-busy-indicator-circle{width:1rem;height:1rem}:host([size="L"]) .ui5-busy-indicator-root{min-width:6.5rem;min-height:2rem}:host([size="L"]) .ui5-busy-indicator-circle:first-child,:host([size="L"]) .ui5-busy-indicator-circle:nth-child(2){margin-inline-end:.25rem}:host([size="L"][text]:not([text=""])) .ui5-busy-indicator-root{min-height:3.25rem}:host([size="L"]) .ui5-busy-indicator-circle{width:2rem;height:2rem}.ui5-busy-indicator-root{display:flex;justify-content:center;align-items:center;position:relative;background-color:inherit;height:inherit;border-radius:inherit}.ui5-busy-indicator-busy-area.ui5-busy-indicator-busy-area-over-content{position:absolute;inset:0;z-index:99}.ui5-busy-indicator-busy-area{display:flex;justify-content:center;align-items:center;background-color:inherit;flex-direction:column;border-radius:inherit}:host([active]) ::slotted(*){opacity:var(--sapContent_DisabledOpacity)}:host([desktop]) .ui5-busy-indicator-busy-area:focus,.ui5-busy-indicator-busy-area:focus-visible{outline:var(--_ui5_busy_indicator_focus_outline);outline-offset:-2px}.ui5-busy-indicator-circles-wrapper{line-height:0}.ui5-busy-indicator-circle{display:inline-block;background-color:currentColor;border-radius:50%}.ui5-busy-indicator-circle:before{content:"";width:100%;height:100%;border-radius:100%}.circle-animation-0{animation:grow 1.6s infinite cubic-bezier(.32,.06,.85,1.11)}.circle-animation-1{animation:grow 1.6s infinite cubic-bezier(.32,.06,.85,1.11);animation-delay:.2s}.circle-animation-2{animation:grow 1.6s infinite cubic-bezier(.32,.06,.85,1.11);animation-delay:.4s}.ui5-busy-indicator-text{width:100%;text-align:center}:host([text-placement="Top"]) .ui5-busy-indicator-text{margin-bottom:.5rem}:host(:not([text-placement])) .ui5-busy-indicator-text,:host([text-placement="Bottom"]) .ui5-busy-indicator-text{margin-top:.5rem}@keyframes grow{0%,50%,to{-webkit-transform:scale(.5);-moz-transform:scale(.5);transform:scale(.5)}25%{-webkit-transform:scale(1);-moz-transform:scale(1);transform:scale(1)}}
`;

    var __decorate$8 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var BusyIndicator_1;
    /**
     * @class
     *
     * ### Overview
     *
     * The `ui5-busy-indicator` signals that some operation is going on and that the
     * user must wait. It does not block the current UI screen so other operations could be triggered in parallel.
     * It displays 3 dots and each dot expands and shrinks at a different rate, resulting in a cascading flow of animation.
     *
     * ### Usage
     * For the `ui5-busy-indicator` you can define the size, the text and whether it is shown or hidden.
     * In order to hide it, use the "active" property.
     *
     * In order to show busy state over an HTML element, simply nest the HTML element in a `ui5-busy-indicator` instance.
     *
     * **Note:** Since `ui5-busy-indicator` has `display: inline-block;` by default and no width of its own,
     * whenever you need to wrap a block-level element, you should set `display: block` to the busy indicator as well.
     *
     * #### When to use:
     *
     * - The user needs to be able to cancel the operation.
     * - Only part of the application or a particular component is affected.
     *
     * #### When not to use:
     *
     * - The operation takes less than one second.
     * - You need to block the screen and prevent the user from starting another activity.
     * - Do not show multiple busy indicators at once.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/BusyIndicator.js";`
     * @constructor
     * @extends UI5Element
     * @public
     * @slot {Array<Node>} default - Determines the content over which the component will appear.
     * @since 1.0.0
     */
    let BusyIndicator = BusyIndicator_1 = class BusyIndicator extends webcomponentsBase.b {
        constructor() {
            super();
            /**
             * Defines the size of the component.
             * @default "M"
             * @public
             */
            this.size = "M";
            /**
             * Defines if the busy indicator is visible on the screen. By default it is not.
             * @default false
             * @public
             */
            this.active = false;
            /**
             * Defines the delay in milliseconds, after which the busy indicator will be visible on the screen.
             * @default 1000
             * @public
             */
            this.delay = 1000;
            /**
             * Defines the placement of the text.
             *
             * @default "Bottom"
             * @public
             */
            this.textPlacement = "Bottom";
            /**
             * Defines if the component is currently in busy state.
             * @private
             */
            this._isBusy = false;
            this._keydownHandler = this._handleKeydown.bind(this);
            this._preventEventHandler = this._preventEvent.bind(this);
        }
        onEnterDOM() {
            this.addEventListener("keydown", this._keydownHandler, {
                capture: true,
            });
            this.addEventListener("keyup", this._preventEventHandler, {
                capture: true,
            });
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
        }
        onExitDOM() {
            if (this._busyTimeoutId) {
                clearTimeout(this._busyTimeoutId);
                delete this._busyTimeoutId;
            }
            this.removeEventListener("keydown", this._keydownHandler, true);
            this.removeEventListener("keyup", this._preventEventHandler, true);
        }
        get ariaTitle() {
            return BusyIndicator_1.i18nBundle.getText(Input.BUSY_INDICATOR_TITLE);
        }
        get labelId() {
            return this.text ? `${this._id}-label` : undefined;
        }
        get textPosition() {
            return {
                top: this.text && this.textPlacement === BusyIndicatorTextPlacement$1.Top,
                bottom: this.text && this.textPlacement === BusyIndicatorTextPlacement$1.Bottom,
            };
        }
        get hasContent() {
            return t(Array.from(this.children));
        }
        onBeforeRendering() {
            if (this.active) {
                if (!this._isBusy && !this._busyTimeoutId) {
                    this._busyTimeoutId = setTimeout(() => {
                        delete this._busyTimeoutId;
                        this._isBusy = true;
                    }, Math.max(0, this.delay));
                }
            }
            else {
                if (this._busyTimeoutId) {
                    clearTimeout(this._busyTimeoutId);
                    delete this._busyTimeoutId;
                }
                this._isBusy = false;
            }
        }
        _handleKeydown(e) {
            if (!this._isBusy) {
                return;
            }
            e.stopImmediatePropagation();
            // move the focus to the last element in this DOM and let TAB continue to the next focusable element
            if (webcomponentsBase.x(e)) {
                this.focusForward = true;
                this.shadowRoot.querySelector("[data-ui5-focus-redirect]").focus();
                this.focusForward = false;
            }
        }
        _preventEvent(e) {
            if (this._isBusy) {
                e.stopImmediatePropagation();
            }
        }
        /**
         * Moves the focus to busy area when coming with SHIFT + TAB
         */
        _redirectFocus(e) {
            if (this.focusForward) {
                return;
            }
            e.preventDefault();
            this.shadowRoot.querySelector(".ui5-busy-indicator-busy-area").focus();
        }
    };
    __decorate$8([
        webcomponentsBase.s()
    ], BusyIndicator.prototype, "text", void 0);
    __decorate$8([
        webcomponentsBase.s()
    ], BusyIndicator.prototype, "size", void 0);
    __decorate$8([
        webcomponentsBase.s({ type: Boolean })
    ], BusyIndicator.prototype, "active", void 0);
    __decorate$8([
        webcomponentsBase.s({ type: Number })
    ], BusyIndicator.prototype, "delay", void 0);
    __decorate$8([
        webcomponentsBase.s()
    ], BusyIndicator.prototype, "textPlacement", void 0);
    __decorate$8([
        webcomponentsBase.s({ type: Boolean })
    ], BusyIndicator.prototype, "_isBusy", void 0);
    __decorate$8([
        Input.i("@ui5/webcomponents")
    ], BusyIndicator, "i18nBundle", void 0);
    BusyIndicator = BusyIndicator_1 = __decorate$8([
        webcomponentsBase.m({
            tag: "ui5-busy-indicator",
            languageAware: true,
            styles: busyIndicatorCss,
            renderer: Input.y,
            template: BusyIndicatorTemplate,
        })
    ], BusyIndicator);
    BusyIndicator.define();
    var BusyIndicator$1 = BusyIndicator;

    function ListTemplate() {
        return (Input.jsx("div", { class: "ui5-list-root", onFocusIn: this._onfocusin, onKeyDown: this._onkeydown, onDragEnter: this._ondragenter, onDragOver: this._ondragover, onDrop: this._ondrop, onDragLeave: this._ondragleave, "onui5-_close": this.onItemClose, "onui5-toggle": this.onItemToggle, "onui5-request-tabindex-change": this.onItemTabIndexChange, "onui5-_focused": this.onItemFocused, "onui5-forward-after": this.onForwardAfter, "onui5-forward-before": this.onForwardBefore, "onui5-selection-requested": this.onSelectionRequested, "onui5-focus-requested": this.onFocusRequested, "onui5-_press": this.onItemPress, children: Input.jsxs(BusyIndicator$1, { id: `${this._id}-busyIndicator`, delay: this.loadingDelay, active: this.showBusyIndicatorOverlay, class: "ui5-list-busy-indicator", children: [Input.jsxs("div", { class: "ui5-list-container", children: [this.header.length > 0 && Input.jsx("slot", { name: "header" }), this.shouldRenderH1 &&
                                Input.jsx("header", { id: this.headerID, class: "ui5-list-header", children: this.headerText }), Input.jsxs("div", { class: "ui5-list-scroll-container", children: [Input.jsx("span", { tabindex: -1, "aria-hidden": "true", class: "ui5-list-start-marker" }), this.hasData &&
                                        Input.jsx("div", { id: `${this._id}-before`, tabindex: 0, role: "none", class: "ui5-list-focusarea" }), Input.jsx("span", { id: `${this._id}-modeLabel`, class: "ui5-hidden-text", children: this.ariaLabelModeText }), Input.jsxs("ul", { id: `${this._id}-listUl`, class: "ui5-list-ul", role: this.listAccessibleRole, "aria-label": this.ariaLabelTxt, "aria-labelledby": this.ariaLabelledBy, "aria-description": this.ariaDescriptionText || undefined, children: [Input.jsx("slot", {}), this.showNoDataText &&
                                                Input.jsx("li", { tabindex: 0, id: `${this._id}-nodata`, class: "ui5-list-nodata", role: this.noDataItemRole, children: Input.jsx("div", { id: `${this._id}-nodata-text`, class: "ui5-list-nodata-text", children: this.noDataText }) })] }), this.growsWithButton && moreRow.call(this), this.footerText &&
                                        Input.jsx("footer", { id: `${this._id}-footer`, class: "ui5-list-footer", children: this.footerText }), this.hasData &&
                                        Input.jsx("div", { id: `${this._id}-after`, tabindex: 0, role: "none", class: "ui5-list-focusarea" }), Input.jsx("span", { tabindex: -1, "aria-hidden": "true", class: "ui5-list-end-marker" })] })] }), Input.jsx(DropIndicator$1, { orientation: "Horizontal", ownerReference: this })] }) }));
    }
    function moreRow() {
        return (Input.jsxs("div", { class: "ui5-growing-button", part: "growing-button", children: [Input.jsxs("div", { id: `${this._id}-growing-btn`, role: "button", tabindex: 0, part: "growing-button-inner", class: {
                        "ui5-growing-button-inner": true,
                        "ui5-growing-button-inner-active": this._loadMoreActive,
                    }, "aria-label": this.growingButtonAriaLabel, "aria-labelledby": this.growingButtonAriaLabelledBy, "aria-describedby": this.growingButtonAriaDescribedBy, onClick: this._onLoadMoreClick, onKeyDown: this._onLoadMoreKeydown, onKeyUp: this._onLoadMoreKeyup, onMouseDown: this._onLoadMoreMousedown, onMouseUp: this._onLoadMoreMouseup, children: [this.loading &&
                            Input.jsx(BusyIndicator$1, { delay: this.loadingDelay, part: "growing-button-busy-indicator", class: "ui5-list-growing-button-busy-indicator", active: true }), Input.jsx("span", { id: `${this._id}-growingButton-text`, class: "ui5-growing-button-text", "growing-button-text": true, children: this._growingButtonText })] }), this.accessibilityAttributes.growingButton?.description &&
                    Input.jsx("span", { id: `${this._id}-growingButton-description`, class: "ui5-hidden-text", children: this.accessibilityAttributes.growingButton.description })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var listCss = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}.ui5-growing-button{display:flex;align-items:center;padding:var(--_ui5_load_more_padding);border-top:1px solid var(--sapList_BorderColor);border-bottom:var(--_ui5_load_more_border-bottom);box-sizing:border-box;cursor:pointer;outline:none}.ui5-growing-button-inner{display:flex;align-items:center;justify-content:center;flex-direction:row;min-height:var(--_ui5_load_more_text_height);width:100%;color:var(--sapButton_TextColor);background-color:var(--sapList_Background);border:var(--_ui5_load_more_border);border-radius:var(--_ui5_load_more_border_radius);box-sizing:border-box}.ui5-growing-button-inner:focus-visible{outline:var(--_ui5_load_more_outline_width) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);outline-offset:-.125rem;border-color:transparent}.ui5-growing-button-inner:hover{background-color:var(--sapList_Hover_Background)}.ui5-growing-button-inner:active,.ui5-growing-button-inner.ui5-growing-button-inner--active{background-color:var(--sapList_Active_Background);border-color:var(--sapList_Active_Background)}.ui5-growing-button-inner:active>*,.ui5-growing-button-inner.ui5-growing-button-inner--active>*{color:var(--sapList_Active_TextColor)}.ui5-growing-button-text{text-align:center;font-family:var(--sapFontFamily);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;box-sizing:border-box}.ui5-growing-button-text{height:var(--_ui5_load_more_text_height);padding:.875rem 1rem 1rem;font-size:var(--_ui5_load_more_text_font_size);font-weight:700}:host([loading]) .ui5-list-growing-button-busy-indicator:not([_is-busy]){display:none}:host([loading]) .ui5-list-growing-button-busy-indicator[_is-busy]+.ui5-growing-button-text{padding-left:.5rem}:host(:not([hidden])){display:block;max-width:100%;width:100%;-webkit-tap-highlight-color:transparent}:host([indent]) .ui5-list-root{padding:2rem}:host([separators="None"]) .ui5-list-nodata{border-bottom:0}.ui5-list-root,.ui5-list-busy-indicator,.ui5-list-container{width:100%;height:100%;position:relative;box-sizing:border-box}.ui5-list-scroll-container{overflow:auto;height:100%;width:100%}.ui5-list-ul{list-style-type:none;padding:0;margin:0}.ui5-list-ul:focus{outline:none}.ui5-list-focusarea{position:fixed}.ui5-list-header{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;box-sizing:border-box;font-size:var(--sapFontHeader4Size);font-family:var(--sapFontFamily);color:var(--sapGroup_TitleTextColor);height:3rem;line-height:3rem;padding:0 1rem;background-color:var(--sapGroup_TitleBackground);border-bottom:1px solid var(--sapGroup_TitleBorderColor)}.ui5-list-footer{height:2rem;box-sizing:border-box;-webkit-text-size-adjust:none;font-size:var(--sapFontSize);font-family:var(--sapFontFamily);line-height:2rem;background-color:var(--sapList_FooterBackground);color:var(--ui5_list_footer_text_color);padding:0 1rem;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.ui5-list-nodata{list-style-type:none;display:-webkit-box;display:flex;-webkit-box-align:center;align-items:center;-webkit-box-pack:center;justify-content:center;color:var(--sapTextColor);background-color:var(--sapList_Background);border-bottom:1px solid var(--sapList_BorderColor);padding:0 1rem!important;outline:none;min-height:var(--_ui5_list_no_data_height);font-size:var(--_ui5_list_no_data_font_size);font-family:var(--sapFontFamily);position:relative}.ui5-list-nodata:focus:after{content:"";border:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);position:absolute;inset:.125rem;pointer-events:none}.ui5-list-nodata-text{overflow:hidden;text-overflow:ellipsis;white-space:normal;margin:var(--_ui5_list_item_content_vertical_offset) 0}:host([growing="Scroll"]) .ui5-list-end-marker{display:inline-block}:host([sticky-header]) ::slotted([slot="header"]),:host([sticky-header]) .ui5-list-header{position:sticky;top:0;z-index:100}
`;

    const name$f = "edit";
    const pathData$f = "M15.821 2.571c.12.167.179.31.179.429 0 .143-.06.274-.179.393L4.214 15.036c-.095.095-.19.143-.285.143L0 16l.786-3.929a.44.44 0 0 1 .143-.321L12.57.143A.531.531 0 0 1 12.964 0a.53.53 0 0 1 .393.143l2.464 2.428ZM11.5 6.107 9.857 4.5l-8 7.964L3.5 14.107l8-8Zm3.107-3.143-1.643-1.571-2.285 2.286 1.607 1.607 2.321-2.322Z";
    const ltr$f = false;
    const viewBox$f = "0 0 16 16";
    const collection$f = "SAP-icons-v4";
    const packageName$f = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$f, { pathData: pathData$f, ltr: ltr$f, viewBox: viewBox$f, collection: collection$f, packageName: packageName$f });

    const name$e = "edit";
    const pathData$e = "M11.621.515a1.75 1.75 0 0 1 2.48 0l1.383 1.388a1.752 1.752 0 0 1-.004 2.477L4.03 15.781A.751.751 0 0 1 3.5 16H.75a.75.75 0 0 1-.75-.75v-2.751a.75.75 0 0 1 .219-.53L11.62.515ZM1.808 12.498l1.691 1.692 7.936-7.9-1.743-1.712-7.884 7.92Zm11.23-10.924a.25.25 0 0 0-.354 0l-1.932 1.94 1.746 1.716 1.924-1.914a.25.25 0 0 0 0-.353l-1.384-1.389Z";
    const ltr$e = false;
    const viewBox$e = "0 0 16 16";
    const collection$e = "SAP-icons-v5";
    const packageName$e = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$e, { pathData: pathData$e, ltr: ltr$e, viewBox: viewBox$e, collection: collection$e, packageName: packageName$e });

    var editIcon = "edit";

    /**
     * Different types of Highlight .
     *
     * @public
     */
    var Highlight;
    (function (Highlight) {
        /**
         * @public
         */
        Highlight["None"] = "None";
        /**
         * @public
         */
        Highlight["Positive"] = "Positive";
        /**
         * @public
         */
        Highlight["Critical"] = "Critical";
        /**
         * @public
         */
        Highlight["Negative"] = "Negative";
        /**
         * @public
         */
        Highlight["Information"] = "Information";
    })(Highlight || (Highlight = {}));
    var Highlight$1 = Highlight;

    /**
     * Different list item types.
     * @public
     */
    var ListItemType;
    (function (ListItemType) {
        /**
         * Indicates the list item does not have any active feedback when item is pressed.
         * @public
         */
        ListItemType["Inactive"] = "Inactive";
        /**
         * Indicates the list item does not have any active feedback when item is pressed,
         * but the item can still be selected when a selection mode is active
         * (via the item body, Space/Enter, or the checkbox/radio).
         * The `item-click` event is not fired for items of this type.
         * @public
         * @since 2.26.0
         */
        ListItemType["InactiveSelectable"] = "InactiveSelectable";
        /**
         * Indicates that the item is clickable via active feedback when item is pressed.
         * @public
         */
        ListItemType["Active"] = "Active";
        /**
         * Enables detail button of the list item that fires detail-click event.
         * @public
         */
        ListItemType["Detail"] = "Detail";
        /**
         * Enables the type of navigation, which is specified to add an arrow at the end of the items and fires navigate-click event.
         * @public
         */
        ListItemType["Navigation"] = "Navigation";
    })(ListItemType || (ListItemType = {}));
    var ListItemType$1 = ListItemType;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var styles = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host([navigated]) .ui5-li-root .ui5-li-navigated{width:.1875rem;position:absolute;right:0;top:0;bottom:0;background-color:var(--sapList_SelectionBorderColor)}:host([active][actionable]) .ui5-li-root .ui5-li-icon{color:var(--sapList_Active_TextColor)}:host([active][actionable]) .ui5-li-title,:host([active][actionable]) .ui5-li-desc,:host([active][actionable]) .ui5-li-additional-text{color:var(--sapList_Active_TextColor)}:host([active][actionable]) .ui5-li-additional-text{text-shadow:none}:host([additional-text-state="Critical"]) .ui5-li-additional-text{color:var(--sapCriticalTextColor)}:host([additional-text-state="Positive"]) .ui5-li-additional-text{color:var(--sapPositiveTextColor)}:host([additional-text-state="Negative"]) .ui5-li-additional-text{color:var(--sapNegativeTextColor)}:host([additional-text-state="Information"]) .ui5-li-additional-text{color:var(--sapInformativeTextColor)}:host([has-title][description]){height:5rem}:host([has-title][image]){height:5rem}:host([_has-image]){height:5rem}:host([image]) .ui5-li-content{height:3rem}::slotted(img[slot="image"]){width:var(--_ui5_list_item_img_size);height:var(--_ui5_list_item_img_size);border-radius:var(--ui5-avatar-border-radius);object-fit:contain}::slotted([ui5-icon][slot="image"]){color:var(--sapContent_NonInteractiveIconColor);min-width:var(--_ui5_list_item_icon_size);min-height:var(--_ui5_list_item_icon_size);padding-inline-end:var(--_ui5_list_item_icon_padding-inline-end)}::slotted([ui5-avatar][slot="image"]){min-width:var(--_ui5_list_item_img_size);min-height:var(--_ui5_list_item_img_size);margin-top:var(--_ui5_list_item_img_top_margin);margin-bottom:var(--_ui5_list_item_img_bottom_margin);margin-inline-end:var(--_ui5_list_item_img_hn_margin)}:host([wrapping-type="None"][description]) .ui5-li-root{padding:1rem}:host([description]) .ui5-li-content{height:3rem}:host([has-title][description]) .ui5-li-title{padding-bottom:.5rem}.ui5-li-text-wrapper{flex-direction:column}:host([description]) .ui5-li-text-wrapper{justify-content:space-between;padding:.125rem 0}.ui5-li-description-info-wrapper{display:flex;justify-content:space-between}.ui5-li-additional-text,:host(:not([wrapping-type="Normal"])) .ui5-li-title,.ui5-li-desc{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}:host([wrapping-type="Normal"]){height:auto}:host([wrapping-type="Normal"]) .ui5-li-content{margin:var(--_ui5_list_item_content_vertical_offset) 0}.ui5-li-desc{color:var(--sapContent_LabelColor);font-size:var(--sapFontSize)}:host([description]) .ui5-li-additional-text{align-self:flex-end}.ui5-li-icon{min-width:var(--_ui5_list_item_icon_size);min-height:var(--_ui5_list_item_icon_size);color:var(--sapContent_NonInteractiveIconColor);padding-inline-end:var(--_ui5_list_item_icon_padding-inline-end)}:host([icon-end]) .ui5-li-icon{padding-inline-start:var(--_ui5_list_item_icon_padding-inline-end)}.ui5-li-detailbtn,.ui5-li-deletebtn{display:flex;align-items:center;margin-left:var(--_ui5_list_buttons_left_space)}.ui5-li-multisel-cb,.ui5-li-singlesel-radiobtn,.ui5-li-navigation-arrow{flex-shrink:0}:host([description]) .ui5-li-singlesel-radiobtn{align-self:flex-start;margin-top:var(--_ui5_list_item_selection_btn_margin_top)}:host([description]) .ui5-li-multisel-cb{align-self:flex-start;margin-top:var(--_ui5_list_item_selection_btn_margin_top)}:host([_selection-mode="SingleStart"][wrapping-type]) .ui5-li-root{padding-inline:0 1rem}:host([_selection-mode="Multiple"][wrapping-type]) .ui5-li-root{padding-inline:0 1rem}:host([_selection-mode="SingleEnd"][wrapping-type]) .ui5-li-root{padding-inline:1rem 0}:host [ui5-checkbox].ui5-li-singlesel-radiobtn{margin-right:var(--_ui5_list_item_cb_margin_right)}.ui5-li-highlight{position:absolute;width:.375rem;bottom:0;left:0;top:0;border-inline-end:.0625rem solid var(--ui5-listitem-background-color);box-sizing:border-box}:host([highlight="Negative"]) .ui5-li-highlight{background:var(--sapErrorBorderColor)}:host([highlight="Critical"]) .ui5-li-highlight{background:var(--sapWarningBorderColor)}:host([highlight="Positive"]) .ui5-li-highlight{background:var(--sapSuccessBorderColor)}:host([highlight="Information"]) .ui5-li-highlight{background:var(--sapInformationBorderColor)}:host([wrapping-type="Normal"][description]),:host([wrapping-type="Normal"][has-title][description]),:host([wrapping-type="Normal"][has-title][image]){height:auto;min-height:5rem}:host([wrapping-type="Normal"][description]) .ui5-li-content,:host([wrapping-type="Normal"][image]) .ui5-li-content{height:auto;min-height:3rem}:host([wrapping-type="Normal"][has-title][description]) .ui5-li-title{padding-bottom:.75rem}:host([wrapping-type="Normal"][additional-text]) .ui5-li-additional-text{padding-inline-start:.75rem}:host([wrapping-type="Normal"]) .ui5-li-description-info-wrapper{flex-direction:column}:host([wrapping-type="Normal"]) .ui5-li-description-info-wrapper .ui5-li-additional-text{white-space:normal}:host([wrapping-type="Normal"]) .ui5-li-multisel-cb,:host([wrapping-type="Normal"]) .ui5-li-singlesel-radiobtn{display:flex;align-self:flex-start}:host([wrapping-type="Normal"][description]) .ui5-li-multisel-cb,:host([wrapping-type="Normal"][description]) .ui5-li-singlesel-radiobtn{margin-top:0}:host([wrapping-type="Normal"]) .ui5-li-icon,:host([wrapping-type="Normal"]) .ui5-li-image{display:flex;align-self:flex-start}:host([wrapping-type="Normal"][icon-end]) .ui5-li-icon{margin-top:var(--_ui5_list_item_content_vertical_offset)}:host([wrapping-type="Normal"]) ::slotted([ui5-avatar][slot="image"]){margin-top:0;margin-bottom:0}:host([wrapping-type="Normal"]) .ui5-li-detailbtn,:host([wrapping-type="Normal"]) .ui5-li-deletebtn{margin-inline-start:.875rem}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var listItemAdditionalTextCss = `.ui5-li-additional-text{margin:0 .25rem;color:var(--sapNeutralTextColor);font-size:var(--sapFontSize);min-width:3.75rem;text-align:end;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
`;

    const name$d = "slim-arrow-right";
    const pathData$d = "M5.178 2.87c-.237-.228-.237-.466 0-.715A.445.445 0 0 1 5.505 2c.119 0 .228.052.327.155l4.9 5.13c.179.207.268.446.268.715 0 .27-.09.497-.267.684l-4.901 5.16A.46.46 0 0 1 5.49 14a.46.46 0 0 1-.341-.155.503.503 0 0 1 0-.716L9.9 8.155c.119-.103.119-.217 0-.342L5.178 2.87Z";
    const ltr$d = false;
    const viewBox$d = "0 0 16 16";
    const collection$d = "SAP-icons-v4";
    const packageName$d = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$d, { pathData: pathData$d, ltr: ltr$d, viewBox: viewBox$d, collection: collection$d, packageName: packageName$d });

    const name$c = "slim-arrow-right";
    const pathData$c = "M6.273 3.17a.75.75 0 0 1 1.056.103l3.5 4.247a.75.75 0 0 1 0 .955l-3.5 4.252a.75.75 0 0 1-1.158-.954l3.107-3.775-3.107-3.771a.75.75 0 0 1 .102-1.056Z";
    const ltr$c = false;
    const viewBox$c = "0 0 16 16";
    const collection$c = "SAP-icons-v5";
    const packageName$c = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$c, { pathData: pathData$c, ltr: ltr$c, viewBox: viewBox$c, collection: collection$c, packageName: packageName$c });

    var slimArrowRightIcon = "slim-arrow-right";

    var __decorate$7 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var ListItem_1;
    /**
     * @class
     * A class to serve as a base
     * for the `ListItemStandard` and `ListItemCustom` classes.
     * @constructor
     * @abstract
     * @extends ListItemBase
     * @public
     */
    let ListItem = ListItem_1 = class ListItem extends ListItemBase$1 {
        constructor() {
            super();
            /**
             * Defines the visual indication and behavior of the list items.
             * Available options are `Active` (by default), `Inactive`, `InactiveSelectable`, `Detail` and `Navigation`.
             *
             * **Note:** When set to `Active` or `Navigation`, the item will provide visual response upon press and hover,
             * while with type `Inactive`, `InactiveSelectable` and `Detail` - will not.
             *
             * **Note:** `InactiveSelectable` behaves like `Inactive` (no active press/hover feedback and the
             * `item-click` event is not fired), but the item can still be selected. Clicking the item body,
             * pressing Space/Enter, or interacting with the selection component (checkbox in Multi mode, radio
             * button in Single modes) toggles the selection when the list has a selection mode.
             * @default "Active"
             * @public
            */
            this.type = "Active";
            /**
             * Defines the additional accessibility attributes that will be applied to the component.
             * The following fields are supported:
             *
             * - **ariaSetsize**: Defines the number of items in the current set  when not all items in the set are present in the DOM.
             * **Note:** The value is an integer reflecting the number of items in the complete set. If the size of the entire set is unknown, set `-1`.
             *
             * 	- **ariaPosinset**: Defines an element's number or position in the current set when not all items are present in the DOM.
             * 	**Note:** The value is an integer greater than or equal to 1, and less than or equal to the size of the set when that size is known.
             *
             * @default {}
             * @public
             * @since 1.15.0
             */
            this.accessibilityAttributes = {};
            /**
             * The navigated state of the list item.
             * If set to `true`, a navigation indicator is displayed at the end of the list item.
             * @default false
             * @public
             * @since 1.10.0
             */
            this.navigated = false;
            /**
             * Indicates if the list item is active, e.g pressed down with the mouse or the keyboard keys.
             * @private
            */
            this.active = false;
            /**
             * Defines the highlight state of the list items.
             * Available options are: `"None"` (by default), `"Positive"`, `"Critical"`, `"Information"` and `"Negative"`.
             * @default "None"
             * @public
             * @since 1.24.0
             */
            this.highlight = "None";
            this._selectionMode = "None";
            /**
             * Indicates whether the list item is in edit mode.
             * When active, Tab cycles through internal focusable elements
             * instead of navigating to the next list item.
             * Toggled by F2; also set by the parent List on F7.
             * @private
             */
            this._editMode = false;
            /**
             * Defines the current media query size.
             * @default "S"
             * @private
             */
            this.mediaRange = "S";
            this.deactivateByKey = (e) => {
                if (webcomponentsBase.b$1(e)) {
                    this.deactivate();
                }
            };
            this.deactivate = () => {
                if (this.active) {
                    this.active = false;
                }
            };
        }
        onBeforeRendering() {
            super.onBeforeRendering();
            this.actionable = (this.type === ListItemType$1.Active || this.type === ListItemType$1.Navigation) && (this._selectionMode !== ListSelectionMode.Delete);
        }
        onEnterDOM() {
            super.onEnterDOM();
            document.addEventListener("mouseup", this.deactivate);
            document.addEventListener("touchend", this.deactivate);
            document.addEventListener("keyup", this.deactivateByKey);
        }
        onExitDOM() {
            document.removeEventListener("mouseup", this.deactivate);
            document.removeEventListener("keyup", this.deactivateByKey);
            document.removeEventListener("touchend", this.deactivate);
        }
        _onkeydown(e) {
            const isInternalElementFocused = e.target !== this.getFocusDomRef();
            if ((webcomponentsBase.A(e) || webcomponentsBase.b$1(e)) && isInternalElementFocused) {
                return;
            }
            super._onkeydown(e);
            const itemActive = this.type === ListItemType$1.Active, itemNavigated = this.typeNavigation;
            if ((webcomponentsBase.A(e) || webcomponentsBase.b$1(e)) && (itemActive || itemNavigated)) {
                this.activate();
            }
            if (webcomponentsBase.ro(e)) {
                this._handleF2();
            }
        }
        _onkeyup(e) {
            super._onkeyup(e);
            if (webcomponentsBase.A(e) || webcomponentsBase.b$1(e)) {
                this.deactivate();
            }
            if (this.modeDelete && webcomponentsBase.X(e)) {
                this.onDelete();
            }
        }
        _onmousedown() {
            this.activate();
        }
        _onmouseup() {
            if (this.getFocusDomRef().matches(":has(:focus-within)")) {
                return;
            }
            this.deactivate();
        }
        _ontouchend() {
            this._onmouseup();
        }
        _onfocusin(e) {
            super._onfocusin(e);
            if (e.target !== this.getFocusDomRef()) {
                this.deactivate();
            }
        }
        _onfocusout(e) {
            if (this._editMode) {
                const relatedTarget = e.relatedTarget;
                if (!relatedTarget || !(this.contains(relatedTarget) || this.shadowRoot.contains(relatedTarget))) {
                    this._editMode = false;
                }
            }
            if (e.target !== this.getFocusDomRef()) {
                return;
            }
            this.deactivate();
        }
        _ondragstart(e) {
            if (!e.dataTransfer) {
                return;
            }
            if (e.target === this._listItem) {
                webcomponentsBase.D$1.setDraggedElement(this, e);
                this.setAttribute("data-moving", "");
                e.dataTransfer.dropEffect = "move";
                e.dataTransfer.effectAllowed = "move";
            }
        }
        _ondragend(e) {
            if (e.target === this._listItem) {
                webcomponentsBase.D$1.clearDraggedElement();
                this.removeAttribute("data-moving");
            }
        }
        /**
         * Called when selection components in Single (ui5-radio-button)
         * and Multi (ui5-checkbox) selection modes are used.
         */
        onMultiSelectionComponentPress(e) {
            if (this.isInactive) {
                return;
            }
            this.fireDecoratorEvent("selection-requested", { item: this, selected: e.target.checked, selectionComponentPressed: true });
        }
        onSingleSelectionComponentPress(e) {
            if (this.isInactive) {
                return;
            }
            this.fireDecoratorEvent("selection-requested", { item: this, selected: !e.target.checked, selectionComponentPressed: true });
        }
        activate() {
            if (this.type === ListItemType$1.Active || this.type === ListItemType$1.Navigation) {
                this.active = true;
            }
        }
        onDelete() {
            this.fireDecoratorEvent("selection-requested", { item: this, selectionComponentPressed: false });
        }
        onDetailClick() {
            this.fireDecoratorEvent("detail-click", { item: this, selected: this.selected });
        }
        fireItemPress(e) {
            if (this.isInactive) {
                return;
            }
            super.fireItemPress(e);
            if (document.activeElement !== this) {
                this.focus();
            }
        }
        get isInactive() {
            return this.type === ListItemType$1.Inactive || this.type === ListItemType$1.Detail;
        }
        get isInactiveSelectable() {
            return this.type === ListItemType$1.InactiveSelectable;
        }
        get placeSelectionElementBefore() {
            return this._selectionMode === ListSelectionMode.Multiple
                || this._selectionMode === ListSelectionMode.SingleStart;
        }
        get placeSelectionElementAfter() {
            return !this.placeSelectionElementBefore
                && (this._selectionMode === ListSelectionMode.SingleEnd || this._selectionMode === ListSelectionMode.Delete);
        }
        get modeSingleSelect() {
            return [
                ListSelectionMode.SingleStart,
                ListSelectionMode.SingleEnd,
                ListSelectionMode.Single,
            ].includes(this._selectionMode);
        }
        get modeMultiple() {
            return this._selectionMode === ListSelectionMode.Multiple;
        }
        get modeDelete() {
            return this._selectionMode === ListSelectionMode.Delete;
        }
        get typeDetail() {
            return this.type === ListItemType$1.Detail;
        }
        get typeNavigation() {
            return this.type === ListItemType$1.Navigation;
        }
        get typeActive() {
            return this.type === ListItemType$1.Active;
        }
        get _ariaSelected() {
            if (this.modeMultiple || this.modeSingleSelect) {
                return this.selected;
            }
            return undefined;
        }
        get listItemAccessibleRole() {
            if (this._forcedAccessibleRole) {
                return this._forcedAccessibleRole;
            }
            if (this.accessibleRole) {
                return this.accessibleRole.toLowerCase();
            }
            return (this._inheritedAccessibleRole || "listitem");
        }
        get ariaSelectedText() {
            let ariaSelectedText;
            // Selected state needs to be supported separately since now the role mapping is list -> listitem[]
            // to avoid the issue of nesting interactive elements, ex. (option -> radio/checkbox);
            // The text is added to aria-describedby because as part of the aria-labelledby
            // the whole content of the item is readout when the aria-labelledby value is changed.
            if (this._ariaSelected !== undefined) {
                ariaSelectedText = this._ariaSelected ? ListItem_1.i18nBundle.getText(Input.LIST_ITEM_SELECTED) : ListItem_1.i18nBundle.getText(Input.LIST_ITEM_NOT_SELECTED);
            }
            return ariaSelectedText;
        }
        get deleteText() {
            return ListItem_1.i18nBundle.getText(Input.DELETE);
        }
        get hasDeleteButtonSlot() {
            return !!this.deleteButton.length;
        }
        get _accessibleNameRef() {
            if (this.accessibleName) {
                // accessibleName is set - return labels excluding content
                return `${this._id}-invisibleText`;
            }
            // accessibleName is not set - return _accInfo.listItemAriaLabel including content
            return `${this._id}-content ${this._id}-invisibleText`;
        }
        get ariaLabelledByText() {
            const texts = [
                this._accInfo.listItemAriaLabel,
                this.accessibleName,
                this.typeActive ? ListItem_1.i18nBundle.getText(Input.LIST_ITEM_ACTIVE) : undefined,
            ].filter(Boolean);
            return texts.join(" ");
        }
        get _ariaDescribedByIds() {
            return `${this._id}-invisibleText-describedby`;
        }
        get _accInfo() {
            return {
                role: this.listItemAccessibleRole,
                ariaExpanded: undefined,
                ariaLevel: undefined,
                ariaLabel: ListItem_1.i18nBundle.getText(Input.ARIA_LABEL_LIST_ITEM_CHECKBOX),
                ariaLabelRadioButton: ListItem_1.i18nBundle.getText(Input.ARIA_LABEL_LIST_ITEM_RADIO_BUTTON),
                ariaSelected: this._ariaSelected,
                ariaSelectedText: this.ariaSelectedText,
                ariaHaspopup: this.accessibilityAttributes.hasPopup,
                setsize: this.accessibilityAttributes.ariaSetsize,
                posinset: this.accessibilityAttributes.ariaPosinset,
                tooltip: this.tooltip,
                ariaDescribedBy: this._ariaDescribedByIds || undefined,
            };
        }
        get _hasHighlightColor() {
            return this.highlight !== Highlight$1.None;
        }
        get hasConfigurableMode() {
            return true;
        }
        get _listItem() {
            return this.shadowRoot.querySelector("li");
        }
        _handleF2() {
            const focusDomRef = this.getFocusDomRef();
            if (webcomponentsBase.t() === focusDomRef) {
                const focusables = this._getFocusableElements();
                if (!focusables.length) {
                    return;
                }
                this._editMode = true;
                focusables[0].focus();
            }
            else {
                this._editMode = false;
                focusDomRef.focus();
            }
        }
        _handleTabNext(e) {
            if (this._editMode) {
                const focusables = this._getFocusableElements();
                const currentIndex = this._indexOfActiveElement(focusables);
                const nextIndex = currentIndex + 1;
                if (currentIndex !== -1 && nextIndex < focusables.length) {
                    e.preventDefault();
                    focusables[nextIndex].focus();
                }
                else if (!this.fireDecoratorEvent("forward-after")) {
                    e.preventDefault();
                }
                return;
            }
            if (!this.fireDecoratorEvent("forward-after")) {
                e.preventDefault();
            }
        }
        _handleTabPrevious(e) {
            if (this._editMode) {
                const focusables = this._getFocusableElements();
                const currentIndex = this._indexOfActiveElement(focusables);
                if (currentIndex > 0) {
                    e.preventDefault();
                    focusables[currentIndex - 1].focus();
                }
                else if (!this.fireDecoratorEvent("forward-before")) {
                    e.preventDefault();
                }
                return;
            }
            if (!this.fireDecoratorEvent("forward-before")) {
                e.preventDefault();
            }
        }
        _getFocusableElements() {
            const focusDomRef = this.getFocusDomRef();
            return focusDomRef ? b(focusDomRef) : [];
        }
        _indexOfActiveElement(focusables) {
            const activeElement = webcomponentsBase.t();
            return focusables.findIndex(el => el === activeElement || (el.shadowRoot !== null && el.shadowRoot.contains(activeElement)));
        }
        _getFocusedElementIndex() {
            return this._indexOfActiveElement(this._getFocusableElements());
        }
        _hasFocusableElements() {
            return this._getFocusableElements().length > 0;
        }
        _isFocusOnInternalElement() {
            return this._indexOfActiveElement(this._getFocusableElements()) !== -1;
        }
        _focusInternalElement(targetIndex) {
            const focusables = this._getFocusableElements();
            if (!focusables.length) {
                return;
            }
            const safeIndex = Math.min(targetIndex, focusables.length - 1);
            const elementToFocus = focusables[safeIndex];
            elementToFocus.focus();
            return safeIndex;
        }
    };
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "type", void 0);
    __decorate$7([
        webcomponentsBase.s({ type: Object })
    ], ListItem.prototype, "accessibilityAttributes", void 0);
    __decorate$7([
        webcomponentsBase.s({ type: Boolean })
    ], ListItem.prototype, "navigated", void 0);
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "tooltip", void 0);
    __decorate$7([
        webcomponentsBase.s({ type: Boolean })
    ], ListItem.prototype, "active", void 0);
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "highlight", void 0);
    __decorate$7([
        webcomponentsBase.s({ type: Boolean })
    ], ListItem.prototype, "selected", void 0);
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "accessibleRole", void 0);
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "_forcedAccessibleRole", void 0);
    __decorate$7([
        webcomponentsBase.s({ noAttribute: true })
    ], ListItem.prototype, "_inheritedAccessibleRole", void 0);
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "_selectionMode", void 0);
    __decorate$7([
        webcomponentsBase.s()
    ], ListItem.prototype, "mediaRange", void 0);
    __decorate$7([
        webcomponentsBase.d()
    ], ListItem.prototype, "deleteButton", void 0);
    __decorate$7([
        Input.i("@ui5/webcomponents")
    ], ListItem, "i18nBundle", void 0);
    ListItem = ListItem_1 = __decorate$7([
        webcomponentsBase.m({
            languageAware: true,
            renderer: Input.y,
            styles: [
                ListItemBase$1.styles,
                listItemAdditionalTextCss,
                styles,
            ],
        })
        /**
         * Fired when the user clicks on the detail button when type is `Detail`.
         * @public
         */
        ,
        Input.l("detail-click", {
            bubbles: true,
        }),
        Input.l("selection-requested", {
            bubbles: true,
        })
    ], ListItem);
    var ListItem$1 = ListItem;

    /**
     * Different Button designs.
     * @public
     */
    var ButtonDesign;
    (function (ButtonDesign) {
        /**
         * default type (no special styling)
         * @public
         */
        ButtonDesign["Default"] = "Default";
        /**
         * accept type (green button)
         * @public
         */
        ButtonDesign["Positive"] = "Positive";
        /**
         * reject style (red button)
         * @public
         */
        ButtonDesign["Negative"] = "Negative";
        /**
         * transparent type
         * @public
         */
        ButtonDesign["Transparent"] = "Transparent";
        /**
         * emphasized type
         * @public
         */
        ButtonDesign["Emphasized"] = "Emphasized";
        /**
         * attention type
         * @public
         */
        ButtonDesign["Attention"] = "Attention";
    })(ButtonDesign || (ButtonDesign = {}));

    /**
     * Determines if the button has special form-related functionality.
     * @public
     */
    var ButtonType;
    (function (ButtonType) {
        /**
         * The button does not do anything special when inside a form
         * @public
         */
        ButtonType["Button"] = "Button";
        /**
         * The button acts as a submit button (submits a form)
         * @public
         */
        ButtonType["Submit"] = "Submit";
        /**
         * The button acts as a reset button (resets a form)
         * @public
         */
        ButtonType["Reset"] = "Reset";
    })(ButtonType || (ButtonType = {}));

    /**
     * Determines where the badge will be placed and how it will be styled.
     * @since 2.7.0
     * @public
     */
    var ButtonBadgeDesign;
    (function (ButtonBadgeDesign) {
        /**
         * The badge is displayed after the text, inside the button.
         * @public
         */
        ButtonBadgeDesign["InlineText"] = "InlineText";
        /**
         * The badge is displayed at the top-end corner of the button.
         *
         * **Note:** According to design guidance, the OverlayText design mode is best used in cozy density to avoid potential visual issues in compact.
         * @public
         */
        ButtonBadgeDesign["OverlayText"] = "OverlayText";
        /**
         * The badge is displayed as an attention dot.
         * @public
         */
        ButtonBadgeDesign["AttentionDot"] = "AttentionDot";
    })(ButtonBadgeDesign || (ButtonBadgeDesign = {}));

    /**
     * Button accessible roles.
     *
     * @public
     * @since 1.23.0
     */
    var ButtonAccessibleRole;
    (function (ButtonAccessibleRole) {
        /**
         * Represents Default (button) ARIA role.
         * @public
         */
        ButtonAccessibleRole["Button"] = "Button";
        /**
         * Represents the ARIA role "link".
         * @public
         */
        ButtonAccessibleRole["Link"] = "Link";
    })(ButtonAccessibleRole || (ButtonAccessibleRole = {}));

    /**
     * Different BusyIndicator sizes.
     * @public
     */
    var BusyIndicatorSize;
    (function (BusyIndicatorSize) {
        /**
         * small size
         * @public
         */
        BusyIndicatorSize["S"] = "S";
        /**
         * medium size
         * @public
         */
        BusyIndicatorSize["M"] = "M";
        /**
         * large size
         * @public
         */
        BusyIndicatorSize["L"] = "L";
    })(BusyIndicatorSize || (BusyIndicatorSize = {}));
    var BusyIndicatorSize$1 = BusyIndicatorSize;

    function ButtonTemplate(injectedProps) {
        return (Input.jsxs(Input.Fragment, { children: [Input.jsxs("button", { type: "button", class: {
                        "ui5-button-root": true,
                        "ui5-button-badge-placement-end": this.badge[0]?.design === "InlineText",
                        "ui5-button-badge-placement-end-top": this.badge[0]?.design === "OverlayText",
                        "ui5-button-badge-dot": this.badge[0]?.design === "AttentionDot"
                    }, disabled: this.disabled, "data-sap-focus-ref": true, "aria-pressed": injectedProps?.ariaPressed, "aria-valuemin": injectedProps?.ariaValueMin, "aria-valuemax": injectedProps?.ariaValueMax, "aria-valuenow": injectedProps?.ariaValueNow, "aria-valuetext": injectedProps?.ariaValueText, onFocusOut: this._onfocusout, onClick: this._onclick, onMouseDown: this._onmousedown, onKeyDown: this._onkeydown, onKeyUp: this._onkeyup, onTouchStart: this._ontouchstart, onTouchEnd: this._ontouchend, tabindex: this.tabIndexValue, "aria-expanded": this._computedAccessibilityAttributes?.expanded, "aria-controls": this._computedAccessibilityAttributes?.controls, "aria-haspopup": this._computedAccessibilityAttributes?.hasPopup, "aria-label": this._computedAccessibilityAttributes?.ariaLabel, "aria-keyshortcuts": this._computedAccessibilityAttributes?.ariaKeyShortcuts, "aria-description": this.ariaDescriptionText, "aria-busy": this.loading ? "true" : undefined, title: this.buttonTitle, part: "button", role: this.effectiveAccRole, children: [this.icon &&
                            Input.jsx(Input.Icon, { class: "ui5-button-icon", name: this.icon, mode: "Decorative", part: "icon" }), Input.jsx("span", { id: `${this._id}-content`, class: "ui5-button-text", children: Input.jsx("bdi", { children: Input.jsx("slot", {}) }) }), this.endIcon &&
                            Input.jsx(Input.Icon, { class: "ui5-button-end-icon", name: this.endIcon, mode: "Decorative", part: "endIcon" }), this.shouldRenderBadge &&
                            Input.jsx("slot", { name: "badge" })] }), this.loading &&
                    Input.jsx(BusyIndicator$1, { id: `${this._id}-button-busy-indicator`, class: "ui5-button-busy-indicator", size: this.iconOnly ? BusyIndicatorSize$1.S : BusyIndicatorSize$1.M, active: true, delay: this.loadingDelay, inert: this.loading })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var buttonCss = `:host{vertical-align:middle}.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host(:not([hidden])){display:inline-block}:host{min-width:var(--_ui5_button_base_min_width);height:var(--_ui5_button_base_height);line-height:normal;font-family:var(--_ui5_button_fontFamily);font-size:var(--sapFontSize);text-shadow:var(--_ui5_button_text_shadow);border-radius:var(--_ui5_button_border_radius);cursor:pointer;background-color:var(--sapButton_Background);border:var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);color:var(--sapButton_TextColor);box-sizing:border-box;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;-webkit-tap-highlight-color:transparent}.ui5-button-root{min-width:inherit;cursor:inherit;height:100%;width:100%;box-sizing:border-box;display:flex;justify-content:center;align-items:center;outline:none;padding:0 var(--_ui5_button_base_padding);position:relative;background:transparent;border:none;color:inherit;text-shadow:inherit;font:inherit;white-space:inherit;overflow:inherit;text-overflow:inherit;letter-spacing:inherit;word-spacing:inherit;line-height:inherit;-webkit-user-select:none;-moz-user-select:none;user-select:none}:host(:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host(:not([hidden]):not([disabled]).ui5_hovered){background:var(--sapButton_Hover_Background);border:1px solid var(--sapButton_Hover_BorderColor);color:var(--sapButton_Hover_TextColor)}.ui5-button-icon,.ui5-button-end-icon{color:inherit;flex-shrink:0}.ui5-button-end-icon{margin-inline-start:var(--_ui5_button_base_icon_margin)}:host([icon-only]:not([has-end-icon])) .ui5-button-root{min-width:auto;padding:0}:host([icon-only]) .ui5-button-text{display:none}.ui5-button-text{outline:none;position:relative;white-space:inherit;overflow:inherit;text-overflow:inherit}:host([has-icon]:not(:empty)) .ui5-button-text{margin-inline-start:var(--_ui5_button_base_icon_margin)}:host([has-end-icon]:not([has-icon]):empty) .ui5-button-end-icon{margin-inline-start:0}:host([disabled]){opacity:var(--sapContent_DisabledOpacity);pointer-events:unset;cursor:default}:host([has-icon]:not([icon-only]):not([has-end-icon])) .ui5-button-text{min-width:calc(var(--_ui5_button_base_min_width) - var(--_ui5_button_base_icon_margin) - 1rem)}:host([disabled]:active){pointer-events:none}:host([desktop]:not([loading])) .ui5-button-root:focus-within:after,:host(:not([active])) .ui5-button-root:focus-visible:after,:host([desktop][active][design="Emphasized"]) .ui5-button-root:focus-within:after,:host([active][design="Emphasized"]) .ui5-button-root:focus-visible:after,:host([desktop][active]) .ui5-button-root:focus-within:before,:host([active]) .ui5-button-root:focus-visible:before{content:"";position:absolute;box-sizing:border-box;pointer-events:none;inset:.0625rem;border:var(--_ui5_button_focused_border);border-radius:var(--_ui5_button_focused_border_radius)}:host([desktop][active]) .ui5-button-root:focus-within:before,:host([active]) .ui5-button-root:focus-visible:before{border-color:var(--_ui5_button_pressed_focused_border_color)}:host([design="Emphasized"][desktop]) .ui5-button-root:focus-within:after,:host([design="Emphasized"]) .ui5-button-root:focus-visible:after{border-color:var(--_ui5_button_emphasized_focused_border_color)}:host([design="Emphasized"][desktop]) .ui5-button-root:focus-within:before,:host([design="Emphasized"]) .ui5-button-root:focus-visible:before{content:"";position:absolute;box-sizing:border-box;inset:.0625rem;border:var(--_ui5_button_emphasized_focused_border_before);border-radius:var(--_ui5_button_focused_border_radius)}.ui5-button-root::-moz-focus-inner{border:0}bdi{display:block;white-space:inherit;overflow:inherit;text-overflow:inherit}:host([ui5-button][active]:not([disabled]):not([non-interactive])){background-image:none;background-color:var(--sapButton_Active_Background);border-color:var(--sapButton_Active_BorderColor);color:var(--sapButton_Active_TextColor)}:host([design="Positive"]){background-color:var(--sapButton_Accept_Background);border-color:var(--sapButton_Accept_BorderColor);color:var(--sapButton_Accept_TextColor)}:host([design="Positive"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host([design="Positive"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered){background-color:var(--sapButton_Accept_Hover_Background);border-color:var(--sapButton_Accept_Hover_BorderColor);color:var(--sapButton_Accept_Hover_TextColor)}:host([ui5-button][design="Positive"][active]:not([non-interactive])){background-color:var(--sapButton_Accept_Active_Background);border-color:var(--sapButton_Accept_Active_BorderColor);color:var(--sapButton_Accept_Active_TextColor)}:host([design="Negative"]){background-color:var(--sapButton_Reject_Background);border-color:var(--sapButton_Reject_BorderColor);color:var(--sapButton_Reject_TextColor)}:host([design="Negative"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host([design="Negative"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered){background-color:var(--sapButton_Reject_Hover_Background);border-color:var(--sapButton_Reject_Hover_BorderColor);color:var(--sapButton_Reject_Hover_TextColor)}:host([ui5-button][design="Negative"][active]:not([non-interactive])){background-color:var(--sapButton_Reject_Active_Background);border-color:var(--sapButton_Reject_Active_BorderColor);color:var(--sapButton_Reject_Active_TextColor)}:host([design="Attention"]){background-color:var(--sapButton_Attention_Background);border-color:var(--sapButton_Attention_BorderColor);color:var(--sapButton_Attention_TextColor)}:host([design="Attention"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host([design="Attention"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered){background-color:var(--sapButton_Attention_Hover_Background);border-color:var(--sapButton_Attention_Hover_BorderColor);color:var(--sapButton_Attention_Hover_TextColor)}:host([ui5-button][design="Attention"][active]:not([non-interactive])){background-color:var(--sapButton_Attention_Active_Background);border-color:var(--sapButton_Attention_Active_BorderColor);color:var(--sapButton_Attention_Active_TextColor)}:host([design="Emphasized"]){background-color:var(--sapButton_Emphasized_Background);border-color:var(--sapButton_Emphasized_BorderColor);border-width:var(--_ui5_button_emphasized_border_width);color:var(--sapButton_Emphasized_TextColor);font-family:var(--sapButton_Emphasized_FontFamily)}:host([design="Emphasized"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host([design="Emphasized"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered){background-color:var(--sapButton_Emphasized_Hover_Background);border-color:var(--sapButton_Emphasized_Hover_BorderColor);border-width:var(--_ui5_button_emphasized_border_width);color:var(--sapButton_Emphasized_Hover_TextColor)}:host([ui5-button][design="Empasized"][active]:not([non-interactive])){background-color:var(--sapButton_Emphasized_Active_Background);border-color:var(--sapButton_Emphasized_Active_BorderColor);color:var(--sapButton_Emphasized_Active_TextColor)}:host([design="Emphasized"][desktop]) .ui5-button-root:focus-within:after,:host([design="Emphasized"]) .ui5-button-root:focus-visible:after{border-color:var(--_ui5_button_emphasized_focused_border_color);outline:none}:host([design="Emphasized"][desktop][active]:not([non-interactive])) .ui5-button-root:focus-within:after,:host([design="Emphasized"][active]:not([non-interactive])) .ui5-button-root:focus-visible:after{border-color:var(--_ui5_button_emphasized_focused_active_border_color)}:host([design="Transparent"]){background-color:var(--sapButton_Lite_Background);color:var(--sapButton_Lite_TextColor);border-color:var(--sapButton_Lite_BorderColor)}:host([design="Transparent"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host([design="Transparent"]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered){background-color:var(--sapButton_Lite_Hover_Background);border-color:var(--sapButton_Lite_Hover_BorderColor);color:var(--sapButton_Lite_Hover_TextColor)}:host([ui5-button][design="Transparent"][active]:not([non-interactive])){background-color:var(--sapButton_Lite_Active_Background);border-color:var(--sapButton_Lite_Active_BorderColor);color:var(--sapButton_Active_TextColor)}:host([ui5-segmented-button-item][active][desktop]) .ui5-button-root:focus-within:after,:host([ui5-segmented-button-item][active]) .ui5-button-root:focus-visible:after,:host([pressed][desktop]) .ui5-button-root:focus-within:after,:host([pressed]) .ui5-button-root:focus-visible:after{border-color:var(--_ui5_button_pressed_focused_border_color);outline:none}:host([ui5-segmented-button-item][desktop]:not(:last-child)) .ui5-button-root:focus-within:after,:host([ui5-segmented-button-item]:not(:last-child)) .ui5-button-root:focus-visible:after{border-top-right-radius:var(--_ui5_button_focused_inner_border_radius);border-bottom-right-radius:var(--_ui5_button_focused_inner_border_radius)}:host([ui5-segmented-button-item][desktop]:not(:first-child)) .ui5-button-root:focus-within:after,:host([ui5-segmented-button-item]:not(:first-child)) .ui5-button-root:focus-visible:after{border-top-left-radius:var(--_ui5_button_focused_inner_border_radius);border-bottom-left-radius:var(--_ui5_button_focused_inner_border_radius)}::slotted([slot="badge"][design="InlineText"]){pointer-events:initial;font-family:var(--sapButton_FontFamily);font-size:var(--sapFontSmallSize);padding-inline-start:.25rem;--_ui5-tag-height: .625rem}::slotted([slot="badge"][design="OverlayText"]){pointer-events:initial;position:absolute;top:0;inset-inline-end:0;margin:var(--_ui5_button_overlay_badge_offset, -.5rem);z-index:1;font-family:var(--sapButton_FontFamily);font-size:var(--sapFontSmallSize);--_ui5-tag-height: .625rem}::slotted([slot="badge"][design="AttentionDot"]){pointer-events:initial;content:"";position:absolute;top:0;inset-inline-end:0;margin:-.25rem;z-index:1}:host(:state(has-overlay-badge)){overflow:visible;margin-inline-end:.3125rem}:host([loading]){position:relative;pointer-events:unset}:host([loading]) .ui5-button-root{opacity:var(--sapContent_DisabledOpacity)}:host([loading][design="Emphasized"]){background-color:inherit;border:inherit}:host([design="Emphasized"][loading]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover),:host([design="Emphasized"][loading]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered){background-color:inherit;border:inherit}:host([design="Emphasized"][loading]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]):hover) .ui5-button-root,:host([design="Emphasized"][loading]:not([active]):not([non-interactive]):not([_is-touch]):not([disabled]).ui5_hovered) .ui5-button-root{background-color:var(--sapButton_Emphasized_Hover_Background)}:host([loading][design="Emphasized"]) .ui5-button-root{background-color:var(--sapButton_Emphasized_Background);border-color:var(--sapButton_Emphasized_BorderColor)}.ui5-button-busy-indicator{position:absolute;height:100%;width:100%;top:0}:host([has-end-icon]:not([icon])) .ui5-button-root{justify-content:flex-start}:host([icon-only]) .ui5-button-root{justify-content:center}:host([has-end-icon]:not([icon]):not(:empty)) .ui5-button-end-icon{padding-inline-start:var(--_ui5_button_base_icon_margin);margin-inline-start:auto}
`;

    var __decorate$6 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Button_1;
    let isGlobalHandlerAttached$2 = false;
    let activeButton = null;
    /**
     * @class
     *
     * ### Overview
     *
     * The `ui5-button` component represents a simple push button.
     * It enables users to trigger actions by clicking or tapping the `ui5-button`, or by pressing
     * certain keyboard keys, such as Enter.
     *
     * ### Usage
     *
     * For the `ui5-button` UI, you can define text, icon, or both. You can also specify
     * whether the text or the icon is displayed first.
     *
     * You can choose from a set of predefined types that offer different
     * styling to correspond to the triggered action.
     *
     * You can set the `ui5-button` as enabled or disabled. An enabled
     * `ui5-button` can be pressed by clicking or tapping it. The button changes
     * its style to provide visual feedback to the user that it is pressed or hovered over with
     * the mouse cursor. A disabled `ui5-button` appears inactive and cannot be pressed.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Button.js";`
     * @csspart button - Used to style the native button element
     * @csspart icon - Used to style the icon in the native button element
     * @csspart endIcon - Used to style the end icon in the native button element
     * @constructor
     * @extends UI5Element
     * @implements { IButton }
     * @public
     * @ui5subcomponent ButtonBadge
     */
    exports.Button = Button_1 = class Button extends webcomponentsBase.b {
        constructor() {
            super();
            /**
             * Defines the component design.
             * @default "Default"
             * @public
             */
            this.design = "Default";
            /**
             * Defines whether the component is disabled.
             * A disabled component can't be pressed or
             * focused, and it is not in the tab chain.
             * @default false
             * @public
             */
            this.disabled = false;
            /**
             * When set to `true`, the component will
             * automatically submit the nearest HTML form element on `press`.
             *
             * **Note:** This property is only applicable within the context of an HTML Form element.`
             * @default false
             * @public
             * @deprecated Set the "type" property to "Submit" to achieve the same result. The "submits" property is ignored if "type" is set to any value other than "Button".
             */
            this.submits = false;
            /**
             * Defines the additional accessibility attributes that will be applied to the component.
             * The following fields are supported:
             *
             * - **expanded**: Indicates whether the button, or another grouping element it controls, is currently expanded or collapsed.
             * Accepts the following string values: `true` or `false`
             *
             * - **hasPopup**: Indicates the availability and type of interactive popup element, such as menu or dialog, that can be triggered by the button.
             * Accepts the following string values: `dialog`, `grid`, `listbox`, `menu` or `tree`.
             *
             * - **ariaLabel**: Defines the accessible ARIA name of the component.
             * Accepts any string value.
             *
             *  - **ariaKeyShortcuts**: Defines keyboard shortcuts that activate or give focus to the button.
             *
             * - **controls**: Identifies the element (or elements) whose contents or presence are controlled by the button element.
             * Accepts a lowercase string value.
             *
             * @public
             * @since 1.2.0
             * @default {}
             */
            this.accessibilityAttributes = {};
            /**
             * Defines whether the button has special form-related functionality.
             *
             * **Note:** This property is only applicable within the context of an HTML Form element.
             * @default "Button"
             * @public
             * @since 1.15.0
             */
            this.type = "Button";
            /**
             * Describes the accessibility role of the button.
             *
             * **Note:** Use <code>ButtonAccessibleRole.Link</code> role only with a press handler, which performs a navigation. In all other scenarios the default button semantics are recommended.
             *
             * @default "Button"
             * @public
             * @since 1.23.0
             */
            this.accessibleRole = "Button";
            /**
             * Used to switch the active state (pressed or not) of the component.
             * @private
             */
            this.active = false;
            /**
             * Defines if a content has been added to the default slot
             * @private
             */
            this.iconOnly = false;
            /**
             * Indicates if the elements has a slotted icon
             * @private
             */
            this.hasIcon = false;
            /**
             * Indicates if the elements has a slotted end icon
             * @private
             */
            this.hasEndIcon = false;
            /**
             * Indicates if the element is focusable
             * @private
             */
            this.nonInteractive = false;
            /**
             * Defines whether the button shows a loading indicator.
             *
             * **Note:** If set to `true`, a busy indicator component will be displayed on the related button.
             * @default false
             * @public
             * @since 2.13.0
             */
            this.loading = false;
            /**
             * Specifies the delay in milliseconds before the loading indicator appears within the associated button.
             * @default 1000
             * @public
             * @since 2.13.0
             */
            this.loadingDelay = 1000;
            /**
             * @private
             */
            this._iconSettings = {};
            /**
             * Defines the tabIndex of the component.
             * @private
             */
            this.forcedTabIndex = "0";
            /**
             * @since 1.0.0
             * @private
             */
            this._isTouch = false;
            this._cancelAction = false;
            this._isSpacePressed = false;
            this._clickHandlerAttached = false;
            this._deactivate = () => {
                if (activeButton) {
                    activeButton._setActiveState(false);
                }
            };
            this._onclickBound = e => {
                if (e instanceof CustomEvent) {
                    return;
                }
                this._onclick(e);
            };
            if (!this._clickHandlerAttached) {
                this.addEventListener("click", this._onclickBound);
                this._clickHandlerAttached = true;
            }
            if (!isGlobalHandlerAttached$2) {
                document.addEventListener("mouseup", this._deactivate);
                isGlobalHandlerAttached$2 = true;
            }
        }
        _ontouchstart() {
            if (this.nonInteractive) {
                return;
            }
            this._setActiveState(true);
        }
        onEnterDOM() {
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
            if (!this._clickHandlerAttached) {
                this.addEventListener("click", this._onclickBound);
                this._clickHandlerAttached = true;
            }
            Input.y$1(this, this._updateAccessibleNameRefTexts.bind(this));
        }
        _updateAccessibleNameRefTexts() {
            this._accessibleNameRefTexts = Input.E(this);
        }
        onExitDOM() {
            if (this._clickHandlerAttached) {
                this.removeEventListener("click", this._onclickBound);
                this._clickHandlerAttached = false;
            }
            if (activeButton === this) {
                activeButton = null;
            }
            Input.T(this);
        }
        async onBeforeRendering() {
            this._setBadgeOverlayStyle();
            this.hasIcon = !!this.icon;
            this.hasEndIcon = !!this.endIcon;
            this.iconOnly = this.isIconOnly;
            const defaultTooltip = await this.getDefaultTooltip();
            this.buttonTitle = this.iconOnly ? this.tooltip ?? defaultTooltip : this.tooltip;
        }
        _setBadgeOverlayStyle() {
            const needsOverflowVisible = this.badge.length && (this.badge[0].design === ButtonBadgeDesign.AttentionDot || this.badge[0].design === ButtonBadgeDesign.OverlayText);
            if (needsOverflowVisible) {
                this._internals.states.add("has-overlay-badge");
            }
            else {
                this._internals.states.delete("has-overlay-badge");
            }
        }
        _onclick(e) {
            e.stopImmediatePropagation();
            if (this.nonInteractive) {
                return;
            }
            if (this.loading) {
                e.preventDefault();
                return;
            }
            const { altKey, ctrlKey, metaKey, shiftKey, } = e;
            const prevented = !this.fireDecoratorEvent("click", {
                originalEvent: e,
                altKey,
                ctrlKey,
                metaKey,
                shiftKey,
            });
            if (prevented) {
                e.preventDefault();
                return;
            }
            if (this._isSubmit) {
                webcomponentsBase.l(this);
            }
            if (this._isReset) {
                webcomponentsBase.u(this);
            }
            if (webcomponentsBase.h()) {
                this.getDomRef()?.focus();
            }
        }
        _onmousedown() {
            if (this.nonInteractive) {
                return;
            }
            this._setActiveState(true);
            activeButton = this; // eslint-disable-line
        }
        _ontouchend(e) {
            if (this.disabled || this.loading) {
                e.preventDefault();
                e.stopPropagation();
            }
            if (this.active) {
                this._setActiveState(false);
            }
            if (activeButton) {
                activeButton._setActiveState(false);
            }
        }
        _onkeydown(e) {
            if (webcomponentsBase.Ko(e) || webcomponentsBase.m$1(e)) {
                this._cancelAction = true;
            }
            else if (webcomponentsBase.A(e)) {
                this._isSpacePressed = true;
            }
            if ((webcomponentsBase.A(e) || webcomponentsBase.b$1(e))) {
                this._setActiveState(true);
            }
            else if (this._cancelAction) {
                this._setActiveState(false);
            }
        }
        _onkeyup(e) {
            const isSpaceKey = webcomponentsBase.A(e);
            const isCancelKey = webcomponentsBase.Ko(e) || webcomponentsBase.m$1(e);
            if (isSpaceKey || webcomponentsBase.K(e)) {
                if (this._cancelAction) {
                    this._cancelAction = false;
                    this._isSpacePressed = false;
                    e.preventDefault();
                    return;
                }
                this._isSpacePressed = false;
            }
            else if (isCancelKey && !this._isSpacePressed) {
                this._cancelAction = false;
            }
            if ((webcomponentsBase.A(e) || webcomponentsBase.b$1(e))) {
                if (this.active) {
                    this._setActiveState(false);
                }
            }
        }
        _onfocusout() {
            if (this.nonInteractive) {
                return;
            }
            this._isSpacePressed = false;
            this._cancelAction = false;
            if (this.active) {
                this._setActiveState(false);
            }
        }
        _setActiveState(active) {
            const eventPrevented = !this.fireDecoratorEvent("active-state-change");
            if (eventPrevented || this.loading) {
                return;
            }
            this.active = active;
        }
        get hasButtonType() {
            return this.design !== ButtonDesign.Default && this.design !== ButtonDesign.Transparent;
        }
        get isIconOnly() {
            return !t(this.text);
        }
        static typeTextMappings() {
            return {
                "Positive": Input.BUTTON_ARIA_TYPE_ACCEPT,
                "Negative": Input.BUTTON_ARIA_TYPE_REJECT,
                "Emphasized": Input.BUTTON_ARIA_TYPE_EMPHASIZED,
                "Attention": Input.BUTTON_ARIA_TYPE_ATTENTION,
            };
        }
        getDefaultTooltip() {
            if (!webcomponentsBase.l$1()) {
                return;
            }
            return webcomponentsBase.x$1(this.icon);
        }
        get buttonTypeText() {
            return Button_1.i18nBundle.getText(Button_1.typeTextMappings()[this.design]);
        }
        get effectiveAccRole() {
            return Input.n(this.accessibleRole);
        }
        get tabIndexValue() {
            if (this.disabled) {
                return;
            }
            const tabindex = this.getAttribute("tabindex");
            if (tabindex) {
                return Number.parseInt(tabindex);
            }
            return this.nonInteractive ? -1 : Number.parseInt(this.forcedTabIndex);
        }
        get ariaLabelText() {
            // Use accessibleNameRef texts (cached), then accessibleName (direct), then textContent as fallback
            const effectiveAriaLabelText = this._accessibleNameRefTexts || this.accessibleName || "";
            const textContent = this.textContent || "";
            const internalLabelText = this.effectiveBadgeDescriptionText || "";
            // Use either the effective aria label text (if accessibleName is provided) or the button's text content
            const mainLabelText = effectiveAriaLabelText || textContent;
            const labelParts = [mainLabelText, internalLabelText].filter(part => part);
            return labelParts.join(" ");
        }
        get ariaDescriptionText() {
            const accessibleDescription = this.accessibleDescription === "" ? undefined : this.accessibleDescription;
            const typeLabelText = this.hasButtonType ? this.buttonTypeText : "";
            const descriptionParts = [accessibleDescription, typeLabelText].filter(part => part);
            return descriptionParts.length > 0 ? descriptionParts.join(" ") : undefined;
        }
        get _computedAccessibilityAttributes() {
            return {
                expanded: this.accessibilityAttributes.expanded,
                hasPopup: this.accessibilityAttributes.hasPopup,
                controls: this.accessibilityAttributes.controls,
                ariaKeyShortcuts: this.accessibilityAttributes.ariaKeyShortcuts,
                ariaLabel: this.accessibilityAttributes.ariaLabel || this.ariaLabelText,
            };
        }
        get accessibilityInfo() {
            return {
                description: this.ariaDescriptionText,
                role: this.effectiveAccRole,
                disabled: this.disabled,
                children: this.text,
                type: this.effectiveAccRoleTranslation,
                label: this.ariaLabelText,
            };
        }
        get effectiveAccRoleTranslation() {
            if (this.accessibleRole === ButtonAccessibleRole.Button) {
                return Button_1.i18nBundle.getText(Input.BUTTON_ROLE_DESCRIPTION);
            }
            if (this.accessibleRole === ButtonAccessibleRole.Link) {
                return Button_1.i18nBundle.getText(Input.LINK_ROLE_DESCRIPTION);
            }
            return "";
        }
        get effectiveBadgeDescriptionText() {
            if (!this.shouldRenderBadge) {
                return "";
            }
            const badgeEffectiveText = this.badge[0].effectiveText;
            // Use distinct i18n keys for singular and plural badge values to ensure proper localization.
            // Some languages have different grammatical rules for singular and plural forms,
            // so separate keys (BUTTON_BADGE_ONE_ITEM and BUTTON_BADGE_MANY_ITEMS) are necessary.
            switch (badgeEffectiveText) {
                case "":
                    return badgeEffectiveText;
                case "1":
                    return Button_1.i18nBundle.getText(Input.BUTTON_BADGE_ONE_ITEM, badgeEffectiveText);
                default:
                    return Button_1.i18nBundle.getText(Input.BUTTON_BADGE_MANY_ITEMS, badgeEffectiveText);
            }
        }
        get _isSubmit() {
            return this.type === ButtonType.Submit || this.submits;
        }
        get _isReset() {
            return this.type === ButtonType.Reset;
        }
        get shouldRenderBadge() {
            return !!this.badge.length && (!!this.badge[0].text.length || this.badge[0].design === ButtonBadgeDesign.AttentionDot);
        }
    };
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "design", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "disabled", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "icon", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "endIcon", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "submits", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "form", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "tooltip", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "accessibleName", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "accessibleNameRef", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Object })
    ], exports.Button.prototype, "accessibilityAttributes", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "accessibleDescription", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "type", void 0);
    __decorate$6([
        webcomponentsBase.s()
    ], exports.Button.prototype, "accessibleRole", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "active", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "iconOnly", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "hasIcon", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "hasEndIcon", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "nonInteractive", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "loading", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Number })
    ], exports.Button.prototype, "loadingDelay", void 0);
    __decorate$6([
        webcomponentsBase.s({ noAttribute: true })
    ], exports.Button.prototype, "buttonTitle", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Object })
    ], exports.Button.prototype, "_iconSettings", void 0);
    __decorate$6([
        webcomponentsBase.s({ noAttribute: true })
    ], exports.Button.prototype, "forcedTabIndex", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean })
    ], exports.Button.prototype, "_isTouch", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], exports.Button.prototype, "_cancelAction", void 0);
    __decorate$6([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], exports.Button.prototype, "_isSpacePressed", void 0);
    __decorate$6([
        webcomponentsBase.s({ noAttribute: true })
    ], exports.Button.prototype, "_accessibleNameRefTexts", void 0);
    __decorate$6([
        webcomponentsBase.d({ type: Node, "default": true })
    ], exports.Button.prototype, "text", void 0);
    __decorate$6([
        webcomponentsBase.d({ type: HTMLElement, invalidateOnChildChange: true })
    ], exports.Button.prototype, "badge", void 0);
    __decorate$6([
        Input.i("@ui5/webcomponents")
    ], exports.Button, "i18nBundle", void 0);
    exports.Button = Button_1 = __decorate$6([
        webcomponentsBase.m({
            tag: "ui5-button",
            formAssociated: true,
            languageAware: true,
            renderer: Input.y,
            template: ButtonTemplate,
            styles: buttonCss,
            shadowRootOptions: { delegatesFocus: true },
        })
        /**
         * Fired when the component is activated either with a mouse/tap or by using the Enter or Space key.
         *
         * **Note:** The event will not be fired if the `disabled` property is set to `true`.
         *
         * @since 2.10.0
         * @public
         * @param {Event} originalEvent Returns original event that comes from user's **click** interaction
         * @param {boolean} altKey Returns whether the "ALT" key was pressed when the event was triggered.
         * @param {boolean} ctrlKey Returns whether the "CTRL" key was pressed when the event was triggered.
         * @param {boolean} metaKey Returns whether the "META" key was pressed when the event was triggered.
         * @param {boolean} shiftKey Returns whether the "SHIFT" key was pressed when the event was triggered.
         */
        ,
        Input.l("click", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired whenever the active state of the component changes.
         * @private
         */
        ,
        Input.l("active-state-change", {
            bubbles: true,
            cancelable: true,
        })
    ], exports.Button);
    exports.Button.define();

    class RadioButtonGroup {
        static hasGroup(groupName) {
            return this.groups.has(groupName);
        }
        static getGroup(groupName) {
            return this.groups.get(groupName);
        }
        static getCheckedRadioFromGroup(groupName) {
            return this.checkedRadios.get(groupName);
        }
        static removeGroup(groupName) {
            this.checkedRadios.delete(groupName);
            return this.groups.delete(groupName);
        }
        static addToGroup(radioBtn, groupName) {
            if (this.hasGroup(groupName)) {
                this.enforceSingleSelection(radioBtn, groupName);
                if (this.getGroup(groupName)) {
                    this.getGroup(groupName).push(radioBtn);
                }
            }
            else {
                this.createGroup(radioBtn, groupName);
            }
            this.updateTabOrder(groupName);
        }
        static removeFromGroup(radioBtn, groupName) {
            const group = this.getGroup(groupName);
            if (!group) {
                return;
            }
            const checkedRadio = this.getCheckedRadioFromGroup(groupName);
            // Remove the radio button from the given group
            group.forEach((_radioBtn, idx, arr) => {
                if (radioBtn._id === _radioBtn._id) {
                    return arr.splice(idx, 1);
                }
            });
            if (checkedRadio === radioBtn) {
                this.checkedRadios.set(groupName, null);
            }
            // Remove the group if it is empty
            if (!group.length) {
                this.removeGroup(groupName);
            }
            this.updateTabOrder(groupName);
        }
        static createGroup(radioBtn, groupName) {
            if (radioBtn.checked) {
                this.checkedRadios.set(groupName, radioBtn);
            }
            this.groups.set(groupName, [radioBtn]);
        }
        static selectNextItem(item, groupName) {
            const group = this.getGroup(groupName);
            if (!group) {
                return;
            }
            const groupLength = group.length, currentItemPosition = group.indexOf(item);
            if (groupLength <= 1) {
                return;
            }
            const nextItemToFocus = this._nextFocusable(currentItemPosition, group);
            if (!nextItemToFocus) {
                return;
            }
            this.updateSelectionInGroup(nextItemToFocus, groupName);
        }
        static updateFormValidity(groupName) {
            const group = this.getGroup(groupName);
            if (!group) {
                return;
            }
            const hasRequired = group.some(r => r.required);
            const hasChecked = group.some(r => r.checked);
            group.forEach(r => {
                r._groupChecked = hasChecked;
                r._groupRequired = hasRequired;
            });
        }
        static updateTabOrder(groupName) {
            const group = this.getGroup(groupName);
            if (!group) {
                return;
            }
            const hasCheckedRadio = group.some(radioBtn => radioBtn.checked);
            group.filter(radioBtn => !radioBtn.disabled).forEach((radioBtn, idx) => {
                let activeElement = webcomponentsBase.t();
                if (activeElement?.classList.contains("ui5-radio-root")) {
                    activeElement = activeElement.getRootNode();
                    if (activeElement instanceof ShadowRoot) {
                        activeElement = activeElement.host;
                    }
                }
                if (hasCheckedRadio) {
                    if (activeElement?.hasAttribute("ui5-radio-button") && activeElement.readonly) {
                        radioBtn._tabIndex = activeElement === radioBtn && radioBtn.readonly ? 0 : -1;
                    }
                    else {
                        radioBtn._tabIndex = radioBtn.checked ? 0 : -1;
                    }
                }
                else {
                    radioBtn._tabIndex = idx === 0 ? 0 : -1;
                }
            });
        }
        static selectPreviousItem(item, groupName) {
            const group = this.getGroup(groupName);
            if (!group) {
                return;
            }
            const groupLength = group.length, currentItemPosition = group.indexOf(item);
            if (groupLength <= 1) {
                return;
            }
            const previousItemToFocus = this._previousFocusable(currentItemPosition, group);
            if (!previousItemToFocus) {
                return;
            }
            this.updateSelectionInGroup(previousItemToFocus, groupName);
        }
        static selectItem(item, groupName) {
            this.updateSelectionInGroup(item, groupName);
            this.updateTabOrder(groupName);
            this.updateFormValidity(groupName);
        }
        static updateSelectionInGroup(radioBtnToSelect, groupName) {
            const checkedRadio = this.getCheckedRadioFromGroup(groupName);
            if (checkedRadio && !radioBtnToSelect.readonly) {
                this._deselectRadio(checkedRadio);
                this.checkedRadios.set(groupName, radioBtnToSelect);
            }
            // the focusable radio buttons are the enabled and the read-only ones, but only the enabled are selectable
            if (radioBtnToSelect) {
                radioBtnToSelect.focus();
                if (!radioBtnToSelect.readonly) {
                    this._selectRadio(radioBtnToSelect);
                }
                else {
                    // Ensure updateTabOrder is called after focus
                    setTimeout(() => {
                        this.updateTabOrder(groupName);
                    }, 0);
                }
            }
        }
        static _deselectRadio(radioBtn) {
            if (radioBtn) {
                radioBtn.checked = false;
            }
        }
        static _selectRadio(radioBtn) {
            radioBtn.checked = true;
            radioBtn._checked = true;
            radioBtn.fireDecoratorEvent("change");
        }
        static _nextFocusable(pos, group) {
            if (!group) {
                return null;
            }
            const groupLength = group.length;
            let nextRadioToFocus = null;
            if (pos === groupLength - 1) {
                if (group[0].disabled) {
                    return this._nextFocusable(1, group);
                }
                nextRadioToFocus = group[0];
            }
            else if (group[pos + 1].disabled) {
                return this._nextFocusable(pos + 1, group);
            }
            else {
                nextRadioToFocus = group[pos + 1];
            }
            return nextRadioToFocus;
        }
        static _previousFocusable(pos, group) {
            const groupLength = group.length;
            let previousRadioToFocus = null;
            if (pos === 0) {
                if (group[groupLength - 1].disabled) {
                    return this._previousFocusable(groupLength - 1, group);
                }
                previousRadioToFocus = group[groupLength - 1];
            }
            else if (group[pos - 1].disabled) {
                return this._previousFocusable(pos - 1, group);
            }
            else {
                previousRadioToFocus = group[pos - 1];
            }
            return previousRadioToFocus;
        }
        static enforceSingleSelection(radioBtn, groupName) {
            const checkedRadio = this.getCheckedRadioFromGroup(groupName);
            if (radioBtn.checked) {
                if (!checkedRadio) {
                    this.checkedRadios.set(groupName, radioBtn);
                }
                else if (radioBtn !== checkedRadio) {
                    this._deselectRadio(checkedRadio);
                    this.checkedRadios.set(groupName, radioBtn);
                }
            }
            else if (radioBtn === checkedRadio) {
                this.checkedRadios.set(groupName, null);
            }
            this.updateTabOrder(groupName);
            this.updateFormValidity(groupName);
        }
        static get groups() {
            if (!this._groups) {
                this._groups = new Map();
            }
            return this._groups;
        }
        static get checkedRadios() {
            if (!this._checkedRadios) {
                this._checkedRadios = new Map();
            }
            return this._checkedRadios;
        }
    }

    function RadioButtonTemplate() {
        return (Input.jsxs("div", { role: "radio", class: "ui5-radio-root", part: "root", "aria-checked": this.checked, "aria-disabled": this.effectiveAriaDisabled, "aria-describedby": this.effectiveAriaDescribedBy, "aria-label": this.ariaLabelText, "aria-labelledby": this.ariaLabelledBy, tabindex: this.effectiveTabIndex, onClick: this._onclick, onKeyDown: this._onkeydown, onKeyUp: this._onkeyup, onMouseDown: this._onmousedown, onMouseUp: this._onmouseup, onFocusOut: this._onfocusout, children: [Input.jsxs("div", { class: {
                        "ui5-radio-inner": true,
                        "ui5-radio-inner--hoverable": !this.disabled && !this.readonly && webcomponentsBase.f$1(),
                    }, children: [Input.jsxs("svg", { class: "ui5-radio-svg", focusable: "false", "aria-hidden": "true", children: [Input.jsx("circle", { part: "outer-ring", class: "ui5-radio-svg-outer", cx: "50%", cy: "50%", r: "50%" }), Input.jsx("circle", { part: "inner-ring", class: "ui5-radio-svg-inner", cx: "50%", cy: "50%" })] }), Input.jsx("input", { type: "radio", required: this.required, checked: this.checked, readonly: this.readonly, disabled: this.disabled, name: this.name, "data-sap-no-tab-ref": true })] }), this.text &&
                    Input.jsx(Label$1, { id: `${this._id}-label`, class: "ui5-radio-label", for: this._id, wrappingType: this.wrappingType, children: this.text }), this.hasValueState &&
                    Input.jsx("span", { id: `${this._id}-descr`, class: "ui5-hidden-text", children: this.valueStateText })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var radioButtonCss = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host{vertical-align:middle}:host(:not([hidden])){display:inline-flex;align-items:center}:host{min-width:var(--_ui5_radio_button_min_width);max-width:100%;text-overflow:ellipsis;overflow:hidden;color:var(--_ui5_radio_button_color);border-radius:var(--_ui5_radio_button_border_radius);font-size:var(--sapFontSize)}:host(:not([disabled])) .ui5-radio-root{cursor:pointer}:host([checked]){color:var(--_ui5_radio_button_checked_fill)}:host([checked]) .ui5-radio-svg-inner{fill:var(--_ui5_radio_button_inner_ring_color)}:host([checked]) .ui5-radio-svg-outer{stroke:var(--_ui5_radio_button_outer_ring_color)}:host([disabled]) .ui5-radio-root{color:var(--_ui5_radio_button_color);opacity:var(--sapContent_DisabledOpacity)}:host([disabled][checked]) .ui5-radio-svg-outer{stroke:var(--_ui5_radio_button_color)}:host(:not([disabled])[desktop]) .ui5-radio-root:focus:before,:host(:not([disabled])) .ui5-radio-root:focus-visible:before{content:"";display:var(--_ui5_radio_button_focus_outline);position:absolute;inset:var(--_ui5_radio_button_focus_dist);pointer-events:none;border:var(--_ui5_radio_button_border_width) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);border-radius:var(--_ui5_radio_button_border_radius)}:host(:not([value-state="Negative"]):not([value-state="Critical"]):not([value-state="Positive"]):not([value-state="Information"])) .ui5-radio-root:hover .ui5-radio-inner--hoverable .ui5-radio-svg-outer{stroke:var(--_ui5_radio_button_outer_ring_hover_color)}:host(:not([value-state="Negative"]):not([value-state="Critical"]):not([value-state="Positive"]):not([value-state="Information"])[checked]) .ui5-radio-root:hover .ui5-radio-inner--hoverable .ui5-radio-svg-outer{stroke:var(--_ui5_radio_button_outer_ring_checked_hover_color)}.ui5-radio-root:hover .ui5-radio-inner--hoverable .ui5-radio-svg-outer,:host([checked]) .ui5-radio-root:hover .ui5-radio-inner--hoverable .ui5-radio-svg-outer{fill:var(--_ui5_radio_button_hover_fill)}:host([active][checked]:not([value-state]):not([disabled]):not([readonly])) .ui5-radio-svg-outer{stroke:var(--_ui5_radio_button_outer_ring_checked_hover_color)}:host([active]:not([checked]):not([value-state]):not([disabled]):not([readonly])) .ui5-radio-svg-outer{stroke:var(--_ui5_radio_button_outer_ring_active_color)}:host([text]) .ui5-radio-root{padding-inline-end:var(--_ui5_radio_button_border_width)}:host([text][desktop]) .ui5-radio-root:focus:before,:host([text]) .ui5-radio-root:focus-visible:before{inset-inline-end:0}:host([text]) .ui5-radio-inner{padding-inline-end:var(--_ui5_radio_button_outer_ring_padding_with_label)}:host([checked][readonly]) .ui5-radio-svg-inner{fill:var(--_ui5_radio_button_read_only_inner_ring_color)}:host([readonly]) .ui5-radio-root .ui5-radio-svg-outer{fill:var(--sapField_ReadOnly_Background);stroke:var(--sapField_ReadOnly_BorderColor);stroke-dasharray:var(--_ui5_radio_button_read_only_border_type);stroke-width:var(--_ui5_radio_button_read_only_border_width)}:host([value-state="Negative"]) .ui5-radio-svg-outer,:host([value-state="Critical"]) .ui5-radio-svg-outer{stroke-width:var(--sapField_InvalidBorderWidth)}:host([value-state="Information"]) .ui5-radio-svg-outer{stroke-width:var(--_ui5_radio_button_information_border_width)}:host([value-state="Negative"][checked]) .ui5-radio-svg-inner{fill:var(--_ui5_radio_button_checked_error_fill)}:host([value-state="Negative"]) .ui5-radio-svg-outer,:host([value-state="Negative"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable:hover .ui5-radio-svg-outer{stroke:var(--sapField_InvalidColor);fill:var(--sapField_InvalidBackground)}:host([value-state="Negative"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable .ui5-radio-svg-outer{fill:var(--_ui5_radio_button_hover_fill_error)}:host([value-state="Critical"][checked]) .ui5-radio-svg-inner{fill:var(--_ui5_radio_button_checked_warning_fill)}:host([value-state="Critical"]) .ui5-radio-svg-outer,:host([value-state="Critical"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable:hover .ui5-radio-svg-outer{stroke:var(--sapField_WarningColor);fill:var(--sapField_WarningBackground)}:host([value-state="Critical"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable .ui5-radio-svg-outer{fill:var(--_ui5_radio_button_hover_fill_warning)}:host([value-state="Positive"][checked]) .ui5-radio-svg-inner{fill:var(--_ui5_radio_button_checked_success_fill)}:host([value-state="Positive"]) .ui5-radio-svg-outer,:host([value-state="Positive"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable:hover .ui5-radio-svg-outer{stroke:var(--sapField_SuccessColor);fill:var(--sapField_SuccessBackground)}:host([value-state="Positive"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable .ui5-radio-svg-outer{fill:var(--_ui5_radio_button_hover_fill_success)}:host([value-state="Information"][checked]) .ui5-radio-svg-inner{fill:var(--_ui5_radio_button_checked_information_fill)}:host([value-state="Information"]) .ui5-radio-svg-outer,:host([value-state="Information"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable:hover .ui5-radio-svg-outer{stroke:var(--sapField_InformationColor);fill:var(--sapField_InformationBackground)}:host([value-state="Information"]) .ui5-radio-root:hover .ui5-radio-inner.ui5-radio-inner--hoverable .ui5-radio-svg-outer{fill:var(--_ui5_radio_button_hover_fill_information)}:host([value-state="Negative"]) .ui5-radio-root,:host([value-state="Critical"]) .ui5-radio-root,:host([value-state="Information"]) .ui5-radio-root{stroke-dasharray:var(--_ui5_radio_button_warning_error_border_dash)}.ui5-radio-root{height:auto;position:relative;display:inline-flex;align-items:center;flex-wrap:nowrap;outline:none;max-width:100%;box-sizing:border-box;border:var(--_ui5_radio_button_border);border-radius:var(--_ui5_radio_button_border_radius);padding-block:var(--_ui5_radio_button_label_side_padding);padding-inline-start:var(--_ui5_radio_button_outer_ring_padding)}:host([text]) .ui5-radio-root{padding-inline-start:var(--_ui5_radio_button_outer_ring_padding_with_label)}.ui5-radio-inner{display:flex;align-items:center;align-self:start;padding-inline-end:var(--_ui5_radio_button_outer_ring_padding);flex:1;pointer-events:none}.ui5-radio-inner{outline:none}.ui5-radio-inner input{-webkit-appearance:none;visibility:hidden;width:0;left:0;position:absolute;font-size:inherit;margin:0}[ui5-label].ui5-radio-label{display:flex;align-items:center;padding-inline-end:var(--_ui5_radio_button_label_offset);max-width:100%;pointer-events:none;color:var(--_ui5_radio_button_label_color);overflow-wrap:break-word;font-size:inherit}:host([wrapping-type="None"][text]) [ui5-label].ui5-radio-label{text-overflow:ellipsis;overflow:hidden}.ui5-radio-svg{height:var(--_ui5_radio_button_svg_size);width:var(--_ui5_radio_button_svg_size);overflow:visible;pointer-events:none}.ui5-radio-svg-outer{fill:var(--_ui5_radio_button_outer_ring_bg);stroke:currentColor;stroke-width:var(--_ui5_radio_button_outer_ring_width)}.ui5-radio-svg-inner{fill:none;r:var(--_ui5_radio_button_inner_ring_radius)}.ui5-radio-svg-outer,.ui5-radio-svg-inner{flex-shrink:0}:host(.ui5-li-singlesel-radiobtn) .ui5-radio-root .ui5-radio-inner .ui5-radio-svg-outer{fill:var(--sapList_Background)}
`;

    var __decorate$5 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var RadioButton_1;
    let isGlobalHandlerAttached$1 = false;
    let activeRadio;
    /**
     * @class
     *
     * ### Overview
     *
     * The `ui5-radio-button` component enables users to select a single option from a set of options.
     * When a `ui5-radio-button` is selected by the user, the
     * `change` event is fired.
     * When a `ui5-radio-button` that is within a group is selected, the one
     * that was previously selected gets automatically deselected. You can group radio buttons by using the `name` property.
     *
     * **Note:** If `ui5-radio-button` is not part of a group, it can be selected once, but can not be deselected back.
     *
     * ### Keyboard Handling
     *
     * Once the `ui5-radio-button` is on focus, it might be selected by pressing the Space and Enter keys.
     *
     * The Arrow Down/Arrow Up and Arrow Left/Arrow Right keys can be used to change selection between next/previous radio buttons in one group,
     * while TAB and SHIFT + TAB can be used to enter or leave the radio button group.
     *
     * **Note:** On entering radio button group, the focus goes to the currently selected radio button.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/RadioButton";`
     * @constructor
     * @extends UI5Element
     * @public
     * @csspart outer-ring - Used to style the outer ring of the `ui5-radio-button`.
     * @csspart inner-ring - Used to style the inner ring of the `ui5-radio-button`.
     * @csspart root - Used to style the root DOM element of the component.
     */
    let RadioButton = RadioButton_1 = class RadioButton extends webcomponentsBase.b {
        get formValidityMessage() {
            return RadioButton_1.i18nBundle.getText(Input.FORM_SELECTABLE_REQUIRED2);
        }
        get formValidity() {
            return { valueMissing: this._groupRequired && !this._groupChecked };
        }
        async formElementAnchor() {
            return this.getFocusDomRefAsync();
        }
        get formFormattedValue() {
            return this.checked ? (this.value || "on") : null;
        }
        constructor() {
            super();
            /**
             * Defines whether the component is disabled.
             *
             * **Note:** A disabled component is completely noninteractive.
             * @default false
             * @public
             */
            this.disabled = false;
            /**
             * Defines whether the component is read-only.
             *
             * **Note:** A read-only component isn't editable or selectable.
             * However, because it's focusable, it still provides visual feedback upon user interaction.
             * @default false
             * @public
             */
            this.readonly = false;
            /**
             * Defines whether the component is required.
             * @default false
             * @public
             * @since 1.9.0
             */
            this.required = false;
            /**
             * Defines whether the component is checked or not.
             *
             * **Note:** The property value can be changed with user interaction,
             * either by clicking/tapping on the component,
             * or by using the Space or Enter key.
             *
             * **Note:** Only enabled radio buttons can be checked.
             * Read-only radio buttons are not selectable, and therefore are always unchecked.
             * @default false
             * @formEvents change
             * @formProperty
             * @public
             * @since 1.0.0
             */
            this.checked = false;
            /**
             * Defines the value state of the component.
             * @default "None"
             * @public
             */
            this.valueState = "None";
            /**
             * Defines the form value of the component.
             * When a form with a radio button group is submitted, the group's value
             * will be the value of the currently selected radio button.
             * @default ""
             * @public
             */
            this.value = "";
            /**
             * Defines whether the component text wraps when there is not enough space.
             *
             * **Note:** for option "Normal" the text will wrap and the words will not be broken based on hyphenation.
             * @default "Normal"
             * @public
             */
            this.wrappingType = "Normal";
            /**
             * Defines the active state (pressed or not) of the component.
             * @default false
             * @private
             */
            this.active = false;
            /**
             * Defines if the component is selected in specific group
             * @default false
             * @private
             */
            this._groupChecked = false;
            this._groupRequired = false;
            this._name = "";
            this._checked = false;
            this._deactivate = () => {
                if (activeRadio) {
                    activeRadio.active = false;
                }
            };
            if (!isGlobalHandlerAttached$1) {
                document.addEventListener("mouseup", this._deactivate);
                isGlobalHandlerAttached$1 = true;
            }
        }
        onAfterRendering() {
            this.syncGroup();
        }
        onEnterDOM() {
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
        }
        onExitDOM() {
            this.syncGroup(true);
        }
        syncGroup(forceRemove) {
            const oldGroup = this._name;
            const currentGroup = this.name;
            const oldChecked = this._checked;
            const currentChecked = this.checked;
            if (forceRemove) {
                RadioButtonGroup.removeFromGroup(this, oldGroup);
            }
            if (currentGroup !== oldGroup) {
                if (oldGroup) {
                    // remove the control from the previous group
                    RadioButtonGroup.removeFromGroup(this, oldGroup);
                }
                if (currentGroup) {
                    // add the control to the existing group
                    RadioButtonGroup.addToGroup(this, currentGroup);
                }
            }
            else if (currentGroup && this.isConnected) {
                RadioButtonGroup.enforceSingleSelection(this, currentGroup);
            }
            if (this.name && currentChecked !== oldChecked) {
                RadioButtonGroup.updateTabOrder(this.name);
            }
            this._name = this.name || "";
            this._checked = this.checked;
        }
        _onclick() {
            return this.toggle();
        }
        _handleDown(e) {
            const currentGroup = this.name;
            if (!currentGroup) {
                return;
            }
            e.preventDefault();
            RadioButtonGroup.selectNextItem(this, currentGroup);
        }
        _handleUp(e) {
            const currentGroup = this.name;
            if (!currentGroup) {
                return;
            }
            e.preventDefault();
            RadioButtonGroup.selectPreviousItem(this, currentGroup);
        }
        _onkeydown(e) {
            if (webcomponentsBase.A(e)) {
                this.active = true;
                return e.preventDefault();
            }
            if (webcomponentsBase.b$1(e)) {
                this.active = true;
                return this.toggle();
            }
            const isRTL = this.effectiveDir === "rtl";
            if (webcomponentsBase._(e) || (!isRTL && webcomponentsBase.R$1(e)) || (isRTL && webcomponentsBase.D$2(e))) {
                this._handleDown(e);
            }
            if (webcomponentsBase.P(e) || (!isRTL && webcomponentsBase.D$2(e)) || (isRTL && webcomponentsBase.R$1(e))) {
                this._handleUp(e);
            }
        }
        _onkeyup(e) {
            if (webcomponentsBase.A(e)) {
                this.toggle();
            }
            this.active = false;
        }
        _onmousedown() {
            this.active = true;
            activeRadio = this; // eslint-disable-line
        }
        _onmouseup() {
            this.active = false;
        }
        _onfocusout() {
            this.active = false;
        }
        toggle() {
            if (!this.canToggle()) {
                return this;
            }
            if (!this.name) {
                this.checked = !this.checked;
                this.fireDecoratorEvent("change");
                return this;
            }
            RadioButtonGroup.selectItem(this, this.name);
            return this;
        }
        canToggle() {
            return !(this.disabled || this.readonly || this.checked);
        }
        get effectiveAriaDisabled() {
            return (this.disabled || this.readonly) ? true : undefined;
        }
        get ariaLabelText() {
            return Input.A(this) || undefined;
        }
        get ariaLabelledBy() {
            if (!this.ariaLabelText) {
                return this.text ? `${this._id}-label` : undefined;
            }
            return undefined;
        }
        get effectiveAriaDescribedBy() {
            return this.hasValueState ? `${this._id}-descr` : undefined;
        }
        get hasValueState() {
            return this.valueState !== Input.o.None;
        }
        get valueStateText() {
            switch (this.valueState) {
                case Input.o.Negative:
                    return RadioButton_1.i18nBundle.getText(Input.VALUE_STATE_ERROR);
                case Input.o.Critical:
                    return RadioButton_1.i18nBundle.getText(Input.VALUE_STATE_WARNING);
                case Input.o.Positive:
                    return RadioButton_1.i18nBundle.getText(Input.VALUE_STATE_SUCCESS);
                case Input.o.Information:
                    return RadioButton_1.i18nBundle.getText(Input.VALUE_STATE_INFORMATION);
                default:
                    return "";
            }
        }
        get effectiveTabIndex() {
            const tabindex = this.getAttribute("tabindex");
            if (this.disabled) {
                return -1;
            }
            if (this.name) {
                return this._tabIndex;
            }
            return tabindex ? parseInt(tabindex) : 0;
        }
    };
    __decorate$5([
        webcomponentsBase.s({ type: Boolean })
    ], RadioButton.prototype, "disabled", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Boolean })
    ], RadioButton.prototype, "readonly", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Boolean })
    ], RadioButton.prototype, "required", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Boolean })
    ], RadioButton.prototype, "checked", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "text", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "valueState", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "name", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "value", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "wrappingType", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "accessibleName", void 0);
    __decorate$5([
        webcomponentsBase.s()
    ], RadioButton.prototype, "accessibleNameRef", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Number })
    ], RadioButton.prototype, "_tabIndex", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Boolean })
    ], RadioButton.prototype, "active", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], RadioButton.prototype, "_groupChecked", void 0);
    __decorate$5([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], RadioButton.prototype, "_groupRequired", void 0);
    __decorate$5([
        Input.i("@ui5/webcomponents")
    ], RadioButton, "i18nBundle", void 0);
    RadioButton = RadioButton_1 = __decorate$5([
        webcomponentsBase.m({
            tag: "ui5-radio-button",
            languageAware: true,
            formAssociated: true,
            renderer: Input.y,
            template: RadioButtonTemplate,
            styles: radioButtonCss,
        })
        /**
         * Fired when the component checked state changes.
         * @public
         * @since 1.0.0
         */
        ,
        Input.l("change", {
            bubbles: true,
        })
    ], RadioButton);
    RadioButton.define();
    var RadioButton$1 = RadioButton;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var checkboxCss = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host{-webkit-tap-highlight-color:rgba(0,0,0,0)}:host{vertical-align:middle}:host(:not([hidden])){display:inline-flex;align-items:center}:host([required]){vertical-align:middle}:host{max-width:100%;outline:none;border-radius:var(--_ui5_checkbox_border_radius);transition:var(--_ui5_checkbox_transition);cursor:pointer;user-select:none;-moz-user-select:none;-webkit-user-select:none;-ms-user-select:none;font-size:var(--sapFontSize)}:host([disabled]){cursor:default}:host([disabled]) .ui5-checkbox-root{opacity:var(--_ui5_checkbox_disabled_opacity)}:host([disabled]) .ui5-checkbox-inner{border-color:var(--_ui5_checkbox_inner_disabled_border_color)}:host([disabled]) .ui5-checkbox-label{color:var(--_ui5_checkbox_disabled_label_color)}:host([readonly]:not([value-state="Critical"]):not([value-state="Negative"])) .ui5-checkbox-inner{background:var(--sapField_ReadOnly_Background);border:var(--_ui5_checkbox_inner_readonly_border);color:var(--sapField_TextColor)}:host(:not([wrapping-type="None"])[text]) .ui5-checkbox-root{align-items:flex-start}:host(:not([wrapping-type="None"])[text]) .ui5-checkbox-root .ui5-checkbox-label{overflow-wrap:break-word;align-self:center}:host([desktop][text]:not([wrapping-type="None"])) .ui5-checkbox-root:focus:before,.ui5-checkbox-root[text]:focus-visible:before{inset-block:var(--_ui5_checkbox_wrapped_focus_inset_block)}:host([value-state="Negative"]) .ui5-checkbox-inner,:host([value-state="Negative"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--sapField_InvalidBackground);border:var(--_ui5_checkbox_inner_error_border);color:var(--sapField_InvalidColor)}:host([value-state="Negative"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--_ui5_checkbox_inner_error_background_hover)}:host([value-state="Critical"]) .ui5-checkbox-inner,:host([value-state="Critical"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--sapField_WarningBackground);border:var(--_ui5_checkbox_inner_warning_border);color:var(--_ui5_checkbox_inner_warning_color)}:host([value-state="Critical"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--_ui5_checkbox_inner_warning_background_hover)}:host([value-state="Information"]) .ui5-checkbox-inner,:host([value-state="Information"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--sapField_InformationBackground);border:var(--_ui5_checkbox_inner_information_border);color:var(--_ui5_checkbox_inner_information_color)}:host([value-state="Information"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--_ui5_checkbox_inner_information_background_hover)}:host([value-state="Positive"]) .ui5-checkbox-inner,:host([value-state="Positive"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--sapField_SuccessBackground);border:var(--_ui5_checkbox_inner_success_border);color:var(--sapField_SuccessColor)}:host([value-state="Positive"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--_ui5_checkbox_inner_success_background_hover)}:host([value-state="Critical"]) .ui5-checkbox-icon,:host([value-state="Critical"][indeterminate]) .ui5-checkbox-inner:after{color:var(--_ui5_checkbox_checkmark_warning_color)}.ui5-checkbox-root{position:relative;display:inline-flex;align-items:center;overflow:hidden;max-width:100%;padding-block:var(--_ui5_checkbox_root_side_padding);padding-inline:var(--_ui5_checkbox_wrapper_padding);box-sizing:border-box;outline:none;transition:var(--_ui5_checkbox_transition);border:var(--_ui5_checkbox_default_focus_border);border-radius:var(--_ui5_checkbox_border_radius)}:host([desktop]) .ui5-checkbox-root:focus:before,.ui5-checkbox-root:focus-visible:before{display:var(--_ui5_checkbox_focus_outline_display);content:"";position:absolute;inset-inline:var(--_ui5_checkbox_focus_position);inset-block:var(--_ui5_checkbox_focus_position);border:var(--_ui5_checkbox_focus_outline);border-radius:var(--_ui5_checkbox_focus_border_radius)}:host([text]) .ui5-checkbox-root{padding-inline-end:var(--_ui5_checkbox_right_focus_distance)}:host([text]) .ui5-checkbox-root:focus:before,:host([text]) .ui5-checkbox-root:focus-visible:before{inset-inline-end:0}:host(:hover:not([disabled])){background:var(--_ui5_checkbox_outer_hover_background)}.ui5-checkbox--hoverable .ui5-checkbox-label:hover{color:var(--_ui5_checkbox_label_color)}:host(:not([active]):not([checked]):not([value-state])) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner,:host(:not([active]):not([checked])[value-state="None"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--_ui5_checkbox_hover_background);border-color:var(--_ui5_checkbox_inner_hover_border_color)}:host(:not([active])[checked]:not([value-state])) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner,:host(:not([active])[checked][value-state="None"]) .ui5-checkbox--hoverable:hover .ui5-checkbox-inner{background:var(--_ui5_checkbox_hover_background);border-color:var(--_ui5_checkbox_inner_hover_checked_border_color)}:host([checked]:not([value-state])) .ui5-checkbox-inner,:host([checked][value-state="None"]) .ui5-checkbox-inner{border-color:var(--_ui5_checkbox_inner_selected_border_color)}:host([active]:not([checked]):not([value-state]):not([disabled])) .ui5-checkbox-inner,:host([active]:not([checked])[value-state="None"]:not([disabled])) .ui5-checkbox-inner{border-color:var(--_ui5_checkbox_inner_active_border_color);background-color:var(--_ui5_checkbox_active_background)}:host([active][checked]:not([value-state]):not([disabled])) .ui5-checkbox-inner,:host([active][checked][value-state="None"]:not([disabled])) .ui5-checkbox-inner{border-color:var(--_ui5_checkbox_inner_selected_border_color);background-color:var(--_ui5_checkbox_active_background)}.ui5-checkbox-inner{min-width:var(--_ui5_checkbox_inner_width_height);max-width:var(--_ui5_checkbox_inner_width_height);height:var(--_ui5_checkbox_inner_width_height);max-height:var(--_ui5_checkbox_inner_width_height);flex-shrink:0;border:var(--_ui5_checkbox_inner_border);border-radius:var(--_ui5_checkbox_inner_border_radius);background:var(--_ui5_checkbox_inner_background);color:var(--_ui5_checkbox_checkmark_color);box-sizing:border-box;position:relative;cursor:inherit}:host([indeterminate][checked]) .ui5-checkbox-inner:after{content:"";background-color:currentColor;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%);width:var(--_ui5_checkbox_partially_icon_size);height:var(--_ui5_checkbox_partially_icon_size)}:host input{-webkit-appearance:none;visibility:hidden;width:0;left:0;position:absolute;font-size:inherit}.ui5-checkbox-root .ui5-checkbox-label{margin-inline-start:var(--_ui5_checkbox_label_offset);cursor:inherit;text-overflow:ellipsis;overflow:hidden;pointer-events:none;color:var(--_ui5_checkbox_label_color);font-size:inherit}.ui5-checkbox-icon{width:var(--_ui5_checkbox_icon_size);height:var(--_ui5_checkbox_icon_size);font-size:inherit;color:currentColor;cursor:inherit;position:absolute;left:50%;top:50%;transform:translate(-50%,-50%)}:host([display-only]){cursor:default}:host([display-only]) .ui5-checkbox-display-only-icon-inner [ui5-icon]{color:var(--sapTextColor);width:var(--_ui5_checkbox_icon_size);height:var(--_ui5_checkbox_icon_size)}:host([display-only]) .ui5-checkbox-display-only-icon-inner{min-width:var(--_ui5_checkbox_inner_width_height);max-width:var(--_ui5_checkbox_inner_width_height);height:var(--_ui5_checkbox_inner_width_height);max-height:var(--_ui5_checkbox_inner_width_height);display:flex;align-items:center;justify-content:center}
`;

    const name$b = "accept";
    const pathData$b = "M14.827 2.942c.192.187.224.385.096.593l-7.11 10.18a.48.48 0 0 1-.383.28.524.524 0 0 1-.449-.156L2.146 8.625C2.039 8.52 1.99 8.406 2 8.28a.54.54 0 0 1 .177-.343l.8-.78c.256-.25.502-.25.737 0l3.074 2.997c.107.104.246.15.416.14.171-.01.3-.098.385-.265l5.604-7.775a.482.482 0 0 1 .368-.25.55.55 0 0 1 .432.125l.833.812Z";
    const ltr$b = true;
    const viewBox$b = "0 0 16 16";
    const collection$b = "SAP-icons-v4";
    const packageName$b = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$b, { pathData: pathData$b, ltr: ltr$b, viewBox: viewBox$b, collection: collection$b, packageName: packageName$b });

    const name$a = "accept";
    const pathData$a = "M12.688 3.254a.75.75 0 0 1 1.124.992l-7.5 8.5A.75.75 0 0 1 5.15 12.7l-3-4a.75.75 0 0 1 1.2-.9l2.447 3.263 6.89-7.81Z";
    const ltr$a = true;
    const viewBox$a = "0 0 16 16";
    const collection$a = "SAP-icons-v5";
    const packageName$a = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$a, { pathData: pathData$a, ltr: ltr$a, viewBox: viewBox$a, collection: collection$a, packageName: packageName$a });

    var accept = "accept";

    const name$9 = "complete";
    const pathData$9 = "M12.998 10.002h1V14a.946.946 0 0 1-.297.719.987.987 0 0 1-.703.281H1a.973.973 0 0 1-.719-.281A.973.973 0 0 1 0 14V2.005c0-.271.094-.506.281-.703A.947.947 0 0 1 1 1.005h4v1H1V14h11.998v-3.998ZM14.872.786c.146.146.167.313.063.5l-5.78 8.497a.39.39 0 0 1-.313.219.42.42 0 0 1-.375-.125L4.562 5.535c-.188-.188-.188-.375 0-.563l.656-.656c.208-.208.406-.208.593 0l2.5 2.5a.4.4 0 0 0 .36.124c.135-.02.234-.104.296-.25L13.53.224a.38.38 0 0 1 .297-.219.4.4 0 0 1 .359.125l.687.656Z";
    const ltr$9 = true;
    const viewBox$9 = "0 0 16 16";
    const collection$9 = "SAP-icons-v4";
    const packageName$9 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$9, { pathData: pathData$9, ltr: ltr$9, viewBox: viewBox$9, collection: collection$9, packageName: packageName$9 });

    const name$8 = "complete";
    const pathData$8 = "M10.25 1a.75.75 0 0 1 0 1.5h-6.5c-.69 0-1.25.56-1.25 1.25v8.5c0 .69.56 1.25 1.25 1.25h8.5c.69 0 1.25-.56 1.25-1.25V6.754a.75.75 0 0 1 1.5 0v5.496A2.75 2.75 0 0 1 12.25 15h-8.5A2.75 2.75 0 0 1 1 12.25v-8.5A2.75 2.75 0 0 1 3.75 1h6.5Zm4.435-.741a.75.75 0 0 1 1.127.99L8.704 9.335a.95.95 0 0 1-1.385.045L4.97 7.03a.75.75 0 1 1 1.06-1.06l1.934 1.933L14.684.26Z";
    const ltr$8 = true;
    const viewBox$8 = "0 0 16 16";
    const collection$8 = "SAP-icons-v5";
    const packageName$8 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$8, { pathData: pathData$8, ltr: ltr$8, viewBox: viewBox$8, collection: collection$8, packageName: packageName$8 });

    var complete = "complete";

    const name$7 = "border";
    const pathData$7 = "M14 1c.27 0 .505.094.703.281A.947.947 0 0 1 15 2v12a.947.947 0 0 1-.297.719A.988.988 0 0 1 14 15H2a.973.973 0 0 1-.719-.281A.974.974 0 0 1 1 14V2c0-.292.094-.531.281-.719A.973.973 0 0 1 2 1h12Zm0 1H2v12h12V2Z";
    const ltr$7 = false;
    const viewBox$7 = "0 0 16 16";
    const collection$7 = "SAP-icons-v4";
    const packageName$7 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$7, { pathData: pathData$7, ltr: ltr$7, viewBox: viewBox$7, collection: collection$7, packageName: packageName$7 });

    const name$6 = "border";
    const pathData$6 = "M12.25 1A2.75 2.75 0 0 1 15 3.75v8.5A2.75 2.75 0 0 1 12.25 15h-8.5A2.75 2.75 0 0 1 1 12.25v-8.5A2.75 2.75 0 0 1 3.75 1h8.5Zm-8.5 1.5c-.69 0-1.25.56-1.25 1.25v8.5c0 .69.56 1.25 1.25 1.25h8.5c.69 0 1.25-.56 1.25-1.25v-8.5c0-.69-.56-1.25-1.25-1.25h-8.5Z";
    const ltr$6 = false;
    const viewBox$6 = "0 0 16 16";
    const collection$6 = "SAP-icons-v5";
    const packageName$6 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$6, { pathData: pathData$6, ltr: ltr$6, viewBox: viewBox$6, collection: collection$6, packageName: packageName$6 });

    var border = "border";

    const name$5 = "tri-state";
    const pathData$5 = "M14 1c.27 0 .505.099.703.297A.961.961 0 0 1 15 2v12a.947.947 0 0 1-.297.719A.988.988 0 0 1 14 15H2a.973.973 0 0 1-.719-.281A.974.974 0 0 1 1 14V2c0-.27.094-.505.281-.703A.947.947 0 0 1 2 1h12Zm0 1H2v12h12V2Zm-9 8.781v-5.5c0-.166.083-.25.25-.25h5.5c.167 0 .25.084.25.25v5.5c0 .167-.083.25-.25.25h-5.5c-.167 0-.25-.083-.25-.25Z";
    const ltr$5 = false;
    const viewBox$5 = "0 0 16 16";
    const collection$5 = "SAP-icons-v4";
    const packageName$5 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$5, { pathData: pathData$5, ltr: ltr$5, viewBox: viewBox$5, collection: collection$5, packageName: packageName$5 });

    const name$4 = "tri-state";
    const pathData$4 = "M12.25 1A2.75 2.75 0 0 1 15 3.75v8.5A2.75 2.75 0 0 1 12.25 15h-8.5A2.75 2.75 0 0 1 1 12.25v-8.5A2.75 2.75 0 0 1 3.75 1h8.5Zm-8.5 1.5c-.69 0-1.25.56-1.25 1.25v8.5c0 .69.56 1.25 1.25 1.25h8.5c.69 0 1.25-.56 1.25-1.25v-8.5c0-.69-.56-1.25-1.25-1.25h-8.5ZM9.25 5c.966 0 1.75.784 1.75 1.75v2.5A1.75 1.75 0 0 1 9.25 11h-2.5A1.75 1.75 0 0 1 5 9.25v-2.5C5 5.784 5.784 5 6.75 5h2.5Z";
    const ltr$4 = false;
    const viewBox$4 = "0 0 16 16";
    const collection$4 = "SAP-icons-v5";
    const packageName$4 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$4, { pathData: pathData$4, ltr: ltr$4, viewBox: viewBox$4, collection: collection$4, packageName: packageName$4 });

    var triState = "tri-state";

    function CheckBoxTemplate() {
        return (Input.jsxs("div", { class: {
                "ui5-checkbox-root": true,
                "ui5-checkbox--hoverable": !this.disabled && !this.readonly && webcomponentsBase.f$1(),
            }, role: this.accInfo.role, part: "root", "aria-checked": this.accInfo.ariaChecked, "aria-readonly": this.accInfo.ariaReadonly, "aria-disabled": this.accInfo.ariaDisabled, "aria-label": this.ariaLabelText, "aria-labelledby": this.ariaLabelledBy, "aria-describedby": this.ariaDescribedBy, "aria-required": this.accInfo.ariaRequired, tabindex: this.accInfo.tabindex, onMouseDown: this._onmousedown, onMouseUp: this._onmouseup, onKeyDown: this._onkeydown, onKeyUp: this._onkeyup, onClick: this._onclick, onFocusOut: this._onfocusout, children: [this.isDisplayOnly ?
                    Input.jsx("div", { class: "ui5-checkbox-display-only-icon-inner", children: Input.jsx(Input.Icon, { "aria-hidden": "true", name: displayOnlyIcon.call(this), class: "ui5-checkbox-display-only-icon", part: "icon" }) })
                    :
                        Input.jsx("div", { id: `${this._id}-CbBg`, class: "ui5-checkbox-inner", children: this.isCompletelyChecked &&
                                Input.jsx(Input.Icon, { "aria-hidden": "true", name: accept, class: "ui5-checkbox-icon", part: "icon" }) }), this.accInfo.role === "checkbox" &&
                    Input.jsx("input", { id: `${this._id}-CB`, type: "checkbox", checked: this.checked, value: this.value, readonly: this.readonly, disabled: this.disabled, tabindex: -1, "aria-hidden": "true", "data-sap-no-tab-ref": true }), this.text &&
                    Input.jsx(Label$1, { id: `${this._id}-label`, part: "label", class: "ui5-checkbox-label", wrappingType: this.wrappingType, required: this.required, children: this.text }), this.hasValueState &&
                    Input.jsx("span", { id: `${this._id}-descr`, class: "ui5-hidden-text", children: this.valueStateText })] }));
    }
    function displayOnlyIcon() {
        if (this.isCompletelyChecked) {
            return complete;
        }
        if (this.checked && this.indeterminate) {
            return triState;
        }
        return border;
    }

    var __decorate$4 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var CheckBox_1;
    let isGlobalHandlerAttached = false;
    let activeCb;
    /**
     * @class
     *
     * ### Overview
     *
     * Allows the user to set a binary value, such as true/false or yes/no for an item.
     *
     * The `ui5-checkbox` component consists of a box and a label that describes its purpose.
     * If it's checked, an indicator is displayed inside the box.
     * To check/uncheck the `ui5-checkbox`, the user has to click or tap the square
     * box or its label.
     *
     * The `ui5-checkbox` component only has 2 states - checked and unchecked.
     * Clicking or tapping toggles the `ui5-checkbox` between checked and unchecked state.
     *
     * ### Usage
     *
     * You can define the checkbox text with via the `text` property. If the text exceeds the available width, it is truncated by default.
     * In case you prefer text to truncate, set the `wrappingType` property to "None".
     * The touchable area for toggling the `ui5-checkbox` ends where the text ends.
     *
     * You can disable the `ui5-checkbox` by setting the `disabled` property to
     * `true`,
     * or use the `ui5-checkbox` in read-only mode by setting the `readonly`
     * property to `true`.
     *
     * ### Keyboard Handling
     *
     * The user can use the following keyboard shortcuts to toggle the checked state of the `ui5-checkbox`.
     *
     * - [Space],[Enter] - Toggles between different states: checked, not checked.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/CheckBox.js";`
     * @constructor
     * @extends UI5Element
     * @public
     * @csspart root - Used to style the outermost wrapper of the `ui5-checkbox`
     * @csspart label - Used to style the label of the `ui5-checkbox`
     * @csspart icon - Used to style the icon of the `ui5-checkbox`
     */
    let CheckBox = CheckBox_1 = class CheckBox extends webcomponentsBase.b {
        get formValidityMessage() {
            return CheckBox_1.i18nBundle.getText(Input.FORM_CHECKABLE_REQUIRED);
        }
        get formValidity() {
            return { valueMissing: this.required && !this.checked };
        }
        async formElementAnchor() {
            return this.getFocusDomRefAsync();
        }
        get formFormattedValue() {
            return this.checked ? this.value : null;
        }
        constructor() {
            super();
            /**
             * Defines whether the component is disabled.
             *
             * **Note:** A disabled component is completely noninteractive.
             * @default false
             * @public
             */
            this.disabled = false;
            /**
             * Defines whether the component is read-only.
             *
             * **Note:** A read-only component is not editable,
             * but still provides visual feedback upon user interaction.
             * @default false
             * @public
             */
            this.readonly = false;
            /**
             * Determines whether the `ui5-checkbox` is in display only state.
             *
             * When set to `true`, the `ui5-checkbox` is not interactive, not editable, not focusable
             * and not in the tab chain. This setting is used for forms in review mode.
             *
             * **Note:** When the property `disabled` is set to `true` this property has no effect.
             * @since 1.22.0
             * @public
             * @default false
             */
            this.displayOnly = false;
            /**
             * Defines whether the component is required.
             *
             * **Note:** We advise against using the text property of the checkbox when there is a
             * label associated with it to avoid having two required asterisks.
             * @default false
             * @public
             * @since 1.3.0
             */
            this.required = false;
            /**
            * Defines whether the component is displayed as partially checked.
            *
            * **Note:** The indeterminate state can be set only programmatically and can’t be achieved by user
            * interaction and the resulting visual state depends on the values of the `indeterminate`
            * and `checked` properties:
            *
            * -  If the component is checked and indeterminate, it will be displayed as partially checked
            * -  If the component is checked and it is not indeterminate, it will be displayed as checked
            * -  If the component is not checked, it will be displayed as not checked regardless value of the indeterminate attribute
            * @default false
            * @public
            * @since 1.0.0
            */
            this.indeterminate = false;
            /**
             * Defines if the component is checked.
             *
             * **Note:** The property can be changed with user interaction,
             * either by cliking/tapping on the component, or by
             * pressing the Enter or Space key.
             * @default false
             * @formEvents change
             * @formProperty
             * @public
             */
            this.checked = false;
            /**
             * Defines the value state of the component.
             * @default "None"
             * @public
             */
            this.valueState = "None";
            /**
             * Defines whether the component text wraps when there is not enough space.
             *
             * **Note:** for option "Normal" the text will wrap and the words will not be broken based on hyphenation.
             * **Note:** for option "None" the text will be truncated with an ellipsis.
             * @default "Normal"
             * @public
             */
            this.wrappingType = "Normal";
            /**
             * Defines the form value of the component that is submitted when the checkbox is checked.
             *
             * When a form containing `ui5-checkbox` elements is submitted, only the values of the
             * **checked** checkboxes are included in the form data sent to the server. Unchecked
             * checkboxes do not contribute any data to the form submission.
             *
             * This property is particularly useful for **checkbox groups**, where multiple checkboxes with the same `name` but different `value` properties can be used to represent a set of related options.
             *
             * @default "on"
             * @public
             */
            this.value = "on";
            /**
             * Defines the active state (pressed or not) of the component.
             * @private
             */
            this.active = false;
            this._deactivate = () => {
                if (activeCb) {
                    activeCb.active = false;
                }
            };
            if (!isGlobalHandlerAttached) {
                document.addEventListener("mouseup", this._deactivate);
                isGlobalHandlerAttached = true;
            }
        }
        onEnterDOM() {
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
        }
        _onclick() {
            this.toggle();
        }
        _onmousedown() {
            if (this.readonly || this.disabled) {
                return;
            }
            this.active = true;
            activeCb = this; // eslint-disable-line
        }
        _onmouseup() {
            this.active = false;
        }
        _onfocusout() {
            this.active = false;
        }
        _onkeydown(e) {
            if (webcomponentsBase.A(e)) {
                e.preventDefault();
            }
            if (this.readonly || this.disabled) {
                return;
            }
            if (webcomponentsBase.b$1(e)) {
                this.toggle();
            }
            this.active = true;
        }
        _onkeyup(e) {
            if (webcomponentsBase.A(e)) {
                this.toggle();
            }
            this.active = false;
        }
        toggle() {
            if (this.canToggle()) {
                const lastState = {
                    checked: this.checked,
                    indeterminate: this.indeterminate,
                };
                if (this.indeterminate) {
                    this.indeterminate = false;
                    this.checked = true;
                }
                else {
                    this.checked = !this.checked;
                }
                const changePrevented = !this.fireDecoratorEvent("change");
                // Angular two way data binding
                const valueChangePrevented = !this.fireDecoratorEvent("value-changed");
                if (changePrevented || valueChangePrevented) {
                    this.checked = lastState.checked;
                    this.indeterminate = lastState.indeterminate;
                }
            }
            return this;
        }
        canToggle() {
            return !(this.disabled || this.readonly || this.displayOnly);
        }
        valueStateTextMappings() {
            return {
                "Negative": CheckBox_1.i18nBundle.getText(Input.VALUE_STATE_ERROR),
                "Critical": CheckBox_1.i18nBundle.getText(Input.VALUE_STATE_WARNING),
                "Positive": CheckBox_1.i18nBundle.getText(Input.VALUE_STATE_SUCCESS),
            };
        }
        get ariaLabelText() {
            return Input.A(this) || Input.M(this);
        }
        get classes() {
            return {
                main: {
                    "ui5-checkbox--hoverable": !this.disabled && !this.readonly && webcomponentsBase.f$1(),
                },
            };
        }
        get ariaReadonly() {
            return this.readonly || this.displayOnly ? "true" : undefined;
        }
        get effectiveAriaDisabled() {
            return this.disabled ? "true" : undefined;
        }
        get effectiveAriaChecked() {
            return this.indeterminate && this.checked ? "mixed" : this.checked;
        }
        get ariaLabelledBy() {
            if (!this.ariaLabelText) {
                return this.text ? `${this._id}-label` : undefined;
            }
            return undefined;
        }
        get ariaDescribedBy() {
            return this.hasValueState ? `${this._id}-descr` : undefined;
        }
        get hasValueState() {
            return this.valueState !== Input.o.None;
        }
        get valueStateText() {
            if (this.valueState !== Input.o.None && this.valueState !== Input.o.Information) {
                return this.valueStateTextMappings()[this.valueState];
            }
        }
        get effectiveTabIndex() {
            const tabindex = this.getAttribute("tabindex");
            if (this.tabbable) {
                return tabindex ? parseInt(tabindex) : 0;
            }
        }
        get tabbable() {
            return !this.disabled && !this.displayOnly;
        }
        get isCompletelyChecked() {
            return this.checked && !this.indeterminate;
        }
        get isDisplayOnly() {
            return this.displayOnly && !this.disabled;
        }
        get accessibilityInfo() {
            const checkboxState = this.checked ? CheckBox_1.i18nBundle.getText(Input.CHECKBOX_CHECKED) : CheckBox_1.i18nBundle.getText(Input.CHECKBOX_NOT_CHECKED);
            const description = [this.text || "", checkboxState].filter(Boolean).join(" ");
            return {
                role: this.accInfo.role,
                type: CheckBox_1.i18nBundle.getText(Input.CHECKBOX_ARIA_TYPE),
                description,
                label: this.ariaLabelText,
                disabled: !!this.accInfo.ariaDisabled,
                readonly: !!this.accInfo.ariaReadonly,
                required: this.accInfo.ariaRequired,
            };
        }
        get accInfo() {
            return {
                "role": this._accInfo ? this._accInfo.role : "checkbox",
                "ariaChecked": this._accInfo ? this._accInfo.ariaChecked : this.effectiveAriaChecked,
                "ariaReadonly": this._accInfo ? this._accInfo.ariaReadonly : this.ariaReadonly,
                "ariaDisabled": this._accInfo ? this._accInfo.ariaDisabled : this.effectiveAriaDisabled,
                "ariaRequired": this._accInfo ? this._accInfo.ariaRequired : this.required,
                "tabindex": this._accInfo ? this._accInfo.tabindex : this.effectiveTabIndex,
            };
        }
    };
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "accessibleNameRef", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "accessibleName", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "disabled", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "readonly", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "displayOnly", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "required", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "indeterminate", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "checked", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "text", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "valueState", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "wrappingType", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "name", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], CheckBox.prototype, "value", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], CheckBox.prototype, "active", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Object })
    ], CheckBox.prototype, "_accInfo", void 0);
    __decorate$4([
        Input.i("@ui5/webcomponents")
    ], CheckBox, "i18nBundle", void 0);
    CheckBox = CheckBox_1 = __decorate$4([
        webcomponentsBase.m({
            tag: "ui5-checkbox",
            languageAware: true,
            formAssociated: true,
            renderer: Input.y,
            template: CheckBoxTemplate,
            styles: checkboxCss,
        })
        /**
         * Fired when the component checked state changes.
         * @public
         */
        ,
        Input.l("change", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired to make Angular two way data binding work properly.
         * @private
         */
        ,
        Input.l("value-changed", {
            bubbles: true,
            cancelable: true,
        })
    ], CheckBox);
    CheckBox.define();
    var CheckBox$1 = CheckBox;

    const predefinedHooks$1 = {
        listItemPreContent,
        listItemContent: listItemContent$1,
        imageBegin,
        iconBegin,
        iconEnd,
        selectionElement,
    };
    function ListItemTemplate(hooks) {
        const currentHooks = { ...predefinedHooks$1, ...hooks };
        return Input.jsxs("li", { part: "native-li", "data-sap-focus-ref": true, tabindex: this._effectiveTabIndex, class: this.classes.main, onFocusIn: this._onfocusin, onFocusOut: this._onfocusout, onKeyUp: this._onkeyup, onKeyDown: this._onkeydown, onMouseUp: this._onmouseup, onMouseDown: this._onmousedown, onTouchStart: this._onmousedown, onTouchEnd: this._ontouchend, onClick: this._onclick, draggable: this.movable, onDragStart: this._ondragstart, onDragEnd: this._ondragend, role: this._accInfo.role, title: this._accInfo.tooltip, "aria-expanded": this._accInfo.ariaExpanded, "aria-level": this._accInfo.ariaLevel, "aria-haspopup": this._accInfo.ariaHaspopup, "aria-posinset": this._accInfo.posinset, "aria-setsize": this._accInfo.setsize, "aria-describedby": this._accInfo.ariaDescribedBy, "aria-labelledby": this._accessibleNameRef, "aria-disabled": this._ariaDisabled, "aria-selected": this._accInfo.ariaSelected, "aria-checked": this._accInfo.ariaChecked, "aria-owns": this._accInfo.ariaOwns, "aria-keyshortcuts": this._accInfo.ariaKeyShortcuts, children: [currentHooks.listItemPreContent.call(this), this.placeSelectionElementBefore && selectionElement.call(this), this._hasHighlightColor && Input.jsx("div", { class: "ui5-li-highlight" }), Input.jsxs("div", { part: "content", id: `${this._id}-content`, class: "ui5-li-content", children: [currentHooks.imageBegin.call(this), currentHooks.iconBegin.call(this), currentHooks.listItemContent.call(this)] }), currentHooks.iconEnd.call(this), this.typeDetail && (Input.jsx("div", { class: "ui5-li-detailbtn", children: Input.jsx(exports.Button, { part: "detail-button", design: "Transparent", onClick: this.onDetailClick, icon: editIcon }) })), this.typeNavigation && (Input.jsx(Input.Icon, { name: slimArrowRightIcon, class: "ui5-li-navigation-arrow" })), this.navigated && (Input.jsx("div", { class: "ui5-li-navigated" })), this.placeSelectionElementAfter && (currentHooks.selectionElement.call(this)), Input.jsx("span", { id: `${this._id}-invisibleText`, class: "ui5-hidden-text", children: this.ariaLabelledByText }), Input.jsx("span", { id: `${this._id}-invisibleText-describedby`, class: "ui5-hidden-text", children: this._accInfo.ariaSelectedText })] });
    }
    function listItemPreContent() { }
    function listItemContent$1() { }
    function imageBegin() { }
    function iconBegin() { }
    function iconEnd() { }
    function selectionElement() {
        switch (true) {
            case this.modeSingleSelect:
                return (Input.jsx(RadioButton$1, { part: "radio", disabled: this.isInactive, accessibleName: this._accInfo.ariaLabelRadioButton, tabindex: -1, id: `${this._id}-singleSelectionElement`, class: "ui5-li-singlesel-radiobtn", checked: this.selected, onChange: this.onSingleSelectionComponentPress }));
            case this.modeMultiple:
                return (Input.jsx(CheckBox$1, { part: "checkbox", disabled: this.isInactive, indeterminate: this.indeterminate, tabindex: -1, id: `${this._id}-multiSelectionElement`, class: "ui5-li-multisel-cb", checked: this.selected, accessibleName: this._accInfo.ariaLabel, onChange: this.onMultiSelectionComponentPress }));
            case this.modeDelete:
                return (Input.jsx("div", { class: "ui5-li-deletebtn", children: this.hasDeleteButtonSlot ?
                        (Input.jsx("slot", { name: "deleteButton" })) : (Input.jsx(exports.Button, { part: "delete-button", id: `${this._id}-deleteSelectionElement`, design: "Transparent", icon: Input.decline, onClick: this.onDelete, tooltip: this.deleteText })) }));
        }
    }

    const predefinedHooks = {
        listItemContent,
    };
    function ListItemCustomTemplate(hooks) {
        const currentHooks = { ...predefinedHooks, ...hooks };
        return ListItemTemplate.call(this, currentHooks);
    }
    function listItemContent() {
        return Input.jsx("slot", {});
    }

    let i18nBundle;
    let invisibleText;
    const getBundle = () => {
        i18nBundle ??= new webcomponentsBase.u$1("@ui5/webcomponents-base");
        return i18nBundle;
    };
    const checkVisibility = (element) => {
        return element.checkVisibility() || getComputedStyle(element).display === "contents";
    };
    const applyCustomAnnouncement = (element, text = []) => {
        if (!invisibleText || !invisibleText.isConnected) {
            invisibleText = document.createElement("span");
            invisibleText.id = "ui5-invisible-text";
            invisibleText.hidden = true;
            document.body.appendChild(invisibleText);
        }
        const ariaLabelledByElements = [...(element.ariaLabelledByElements || [])];
        const invisibleTextIndex = ariaLabelledByElements.indexOf(invisibleText);
        text = Array.isArray(text) ? text.filter(Boolean).join(" . ").trim() : text.trim();
        invisibleText.textContent = text;
        if (text && invisibleTextIndex === -1) {
            ariaLabelledByElements.unshift(invisibleText);
            element.ariaLabelledByElements = ariaLabelledByElements;
        }
        else if (!text && invisibleTextIndex > -1) {
            ariaLabelledByElements.splice(invisibleTextIndex, 1);
            element.ariaLabelledByElements = ariaLabelledByElements.length ? ariaLabelledByElements : null;
        }
    };
    const getCustomAnnouncement = (element, options = {}, _isRootElement = true) => {
        if (!element) {
            return "";
        }
        if (element.nodeType === Node.TEXT_NODE) {
            return element.data.trim();
        }
        if (!(element instanceof HTMLElement)) {
            return "";
        }
        if (element.hasAttribute("data-ui5-acc-text")) {
            return element.getAttribute("data-ui5-acc-text") || "";
        }
        if (element.ariaHidden === "true" || !checkVisibility(element)) {
            return _isRootElement ? getBundle().getText(Input.ACC_STATE_EMPTY) : "";
        }
        let childNodes = [];
        const descriptions = [];
        const accessibilityInfo = element.accessibilityInfo;
        const { lessDetails } = options;
        if (accessibilityInfo) {
            const { type, description, required, disabled, readonly, children, } = accessibilityInfo;
            childNodes = children || [];
            type && descriptions.push(type);
            description && descriptions.push(description);
            if (!lessDetails) {
                required && descriptions.push(getBundle().getText(Input.ACC_STATE_REQUIRED));
                disabled && descriptions.push(getBundle().getText(Input.ACC_STATE_DISABLED));
                readonly && descriptions.push(getBundle().getText(Input.ACC_STATE_READONLY));
            }
        }
        else if (element.localName === "slot") {
            childNodes = element.assignedNodes({ flatten: true });
        }
        else {
            childNodes = element.shadowRoot ? [...element.shadowRoot.childNodes] : [...element.childNodes];
        }
        childNodes.forEach(child => {
            const childDescription = getCustomAnnouncement(child, options, false);
            childDescription && descriptions.push(childDescription);
        });
        if (_isRootElement) {
            const hasDescription = descriptions.length > 0;
            if (!hasDescription || !lessDetails) {
                const tabbables = b(element);
                const bundleKey = [
                    hasDescription ? "" : Input.ACC_STATE_EMPTY,
                    Input.ACC_STATE_SINGLE_CONTROL,
                    Input.ACC_STATE_MULTIPLE_CONTROLS,
                ][Math.min(tabbables.length, 2)];
                if (bundleKey) {
                    hasDescription && descriptions.push(".");
                    descriptions.push(getBundle().getText(bundleKey));
                }
            }
        }
        return descriptions.join(" ").trim();
    };

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var ListItemCustomCss = `:host(:not([hidden])){display:block}:host{min-height:var(--_ui5_list_item_base_height);height:auto;box-sizing:border-box}.ui5-li-root.ui5-custom-li-root{pointer-events:inherit;min-height:inherit}.ui5-li-root.ui5-custom-li-root .ui5-li-content{pointer-events:inherit}[ui5-checkbox].ui5-li-singlesel-radiobtn,[ui5-radio-button].ui5-li-singlesel-radiobtn{display:flex;align-items:center}.ui5-li-root.ui5-custom-li-root,[ui5-checkbox].ui5-li-singlesel-radiobtn,[ui5-radio-button].ui5-li-singlesel-radiobtn{min-width:var(--_ui5_custom_list_item_rb_min_width)}:host([_selection-mode="SingleStart"]) .ui5-li-root.ui5-custom-li-root{padding-inline:0 1rem}:host([_selection-mode="Multiple"]) .ui5-li-root.ui5-custom-li-root{padding-inline:0 1rem}:host([_selection-mode="SingleEnd"]) .ui5-li-root.ui5-custom-li-root{padding-inline:1rem 0}
`;

    var __decorate$3 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var ListItemCustom_1;
    /**
     * @class
     *
     * A component to be used as custom list item within the `ui5-list`
     * the same way as the standard `ui5-li`.
     *
     * The component accepts arbitrary HTML content to allow full customization.
     *
     * ### Keyboard Handling
     *
     * Interactive elements placed in the default slot (buttons, links, inputs, etc.)
     * are **not** reached by [Tab] from outside the list. This follows the SAP Fiori
     * "Intentional Edit Pattern" and preserves fast keyboard navigation between items.
     *
     * To activate an interactive element inside a `ui5-li-custom`:
     *
     * - [F2] on the focused item - moves focus to the first interactive element inside the item.
     *   Pressing [F2] again returns focus to the item level.
     * - [F7] on the focused item - moves focus to the last remembered interactive element
     *   inside the item (or to the first interactive element if none is remembered).
     *   Pressing [F7] again saves the current position and returns focus to the item level.
     * - [Tab] or [Shift] + [Tab] then walks through the interactive elements within the item
     *   and continues into the next/previous item.
     * - [Up] or [Down] while focused on an interactive element moves focus to the element
     *   at the same index in the previous/next item; items with no interactive elements
     *   are skipped and `ui5-li-group` boundaries are crossed.
     *
     * See the `ui5-list` "Keyboard Handling" section for the full behavior.
     *
     * @csspart native-li - Used to style the main li tag of the list item
     * @csspart content - Used to style the content area of the list item
     * @csspart detail-button - Used to style the button rendered when the list item is of type detail
     * @csspart delete-button - Used to style the button rendered when the list item is in delete mode
     * @csspart radio - Used to style the radio button rendered when the list item is in single selection mode
     * @csspart checkbox - Used to style the checkbox rendered when the list item is in multiple selection mode
     * @slot {Node[]} default - Defines the content of the component.
     * @constructor
     * @extends ListItem
     * @public
     */
    let ListItemCustom = ListItemCustom_1 = class ListItemCustom extends ListItem$1 {
        constructor() {
            super(...arguments);
            /**
             * Defines whether the item is movable.
             * @default false
             * @public
             * @since 2.0.0
             */
            this.movable = false;
        }
        get isCustomListItem() {
            return true;
        }
        _onkeydown(e) {
            const isFocused = this.matches(":focus");
            const shouldHandle = isFocused
                || webcomponentsBase.x(e) || webcomponentsBase.V(e)
                || webcomponentsBase.ro(e) || webcomponentsBase.io(e)
                || webcomponentsBase.P(e) || webcomponentsBase._(e);
            if (shouldHandle) {
                super._onkeydown(e);
            }
        }
        _onkeyup(e) {
            const isFocused = this.matches(":focus");
            const shouldHandle = isFocused
                || webcomponentsBase.x(e) || webcomponentsBase.V(e)
                || webcomponentsBase.ro(e) || webcomponentsBase.io(e)
                || webcomponentsBase.P(e) || webcomponentsBase._(e);
            if (shouldHandle) {
                super._onkeyup(e);
            }
        }
        get _accessibleNameRef() {
            return `${this._id}-invisibleText`;
        }
        _onfocusin(e) {
            super._onfocusin(e);
            // Skip updating invisible text during drag operations
            if (!this._isDragging() && !this.accessibleName) {
                this._updateInvisibleTextContent();
            }
        }
        _onfocusout(e) {
            super._onfocusout(e);
            // Skip clearing invisible text during drag operations
            if (!this._isDragging() && !this.accessibleName) {
                this._clearInvisibleTextContent();
            }
        }
        /**
         * Checks if this element is currently being dragged
         * @returns True if this element is being dragged
         * @private
         */
        _isDragging() {
            // Check if this specific element has the data-moving attribute
            return this.hasAttribute("data-moving");
        }
        _updateInvisibleTextContent() {
            const listItem = this._listItem;
            if (!listItem) {
                return;
            }
            // Get accessibility announcements
            const accessibilityText = getCustomAnnouncement(this);
            // Apply the announcement using the shared invisible text element from CustomAnnouncement
            applyCustomAnnouncement(listItem, accessibilityText);
        }
        _clearInvisibleTextContent() {
            const listItem = this._listItem;
            if (!listItem) {
                return;
            }
            // Clear the announcement by passing empty text
            applyCustomAnnouncement(listItem, "");
        }
        /**
         * Gets delete button nodes to process for accessibility
         * @returns Array of nodes to process
         * @private
         */
        _getDeleteButtonNodes() {
            if (!this.modeDelete) {
                return [];
            }
            if (this.hasDeleteButtonSlot) {
                // Return custom delete buttons from slot
                return this.deleteButton;
            }
            // Return the built-in delete button from the shadow DOM if it exists
            const deleteButton = this.shadowRoot?.querySelector(`#${this._id}-deleteSelectionElement`);
            return deleteButton ? [deleteButton] : [];
        }
        get classes() {
            const result = super.classes;
            result.main["ui5-custom-li-root"] = true;
            return result;
        }
        get accessibilityInfo() {
            const children = [];
            // Get slotted content elements (default slot)
            const defaultSlot = this.shadowRoot?.querySelector("slot:not([name])");
            if (defaultSlot) {
                const assignedNodes = defaultSlot.assignedNodes({ flatten: true });
                children.push(...assignedNodes);
            }
            // Get delete button nodes
            const deleteButtonNodes = this._getDeleteButtonNodes();
            children.push(...deleteButtonNodes);
            return {
                type: ListItemCustom_1.i18nBundle.getText(Input.LISTITEMCUSTOM_TYPE_TEXT),
                children,
            };
        }
    };
    __decorate$3([
        webcomponentsBase.s({ type: Boolean })
    ], ListItemCustom.prototype, "movable", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], ListItemCustom.prototype, "accessibleName", void 0);
    __decorate$3([
        Input.i("@ui5/webcomponents")
    ], ListItemCustom, "i18nBundle", void 0);
    ListItemCustom = ListItemCustom_1 = __decorate$3([
        webcomponentsBase.m({
            tag: "ui5-li-custom",
            template: ListItemCustomTemplate,
            renderer: Input.y,
            styles: [ListItem$1.styles, ListItemCustomCss],
        })
    ], ListItemCustom);
    ListItemCustom.define();
    const isInstanceOfListItemCustom = webcomponentsBase.r("isCustomListItem");

    var __decorate$2 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var List_1;
    const INFINITE_SCROLL_DEBOUNCE_RATE = 250; // ms
    const PAGE_UP_DOWN_SIZE = 10;
    // Maps the List's accessible-role to the expected child item ARIA role (lowercase)
    const LIST_ACCESSIBLE_ROLE_TO_ITEM_ROLE = {
        Menu: "menuitem",
        Tree: "treeitem",
        ListBox: "option",
    };
    /**
     * @class
     *
     * ### Overview
     *
     * The `ui5-list` component allows displaying a list of items, advanced keyboard
     * handling support for navigating between items, and predefined modes to improve the development efficiency.
     *
     * The `ui5-list` is a container for the available list items:
     *
     * - `ui5-li`
     * - `ui5-li-custom`
     * - `ui5-li-group`
     *
     * To benefit from the built-in selection mechanism, you can use the available
     * selection modes, such as
     * `Single`, `Multiple` and `Delete`.
     *
     * Additionally, the `ui5-list` provides header, footer, and customization for the list item separators.
     *
     * ### Keyboard Handling
     *
     * The `ui5-list` follows the SAP Fiori "Intentional Edit Pattern" (forms-editing variant)
     * and exposes two interaction modes:
     *
     * - **Navigation mode** (default) - Arrow keys move focus between items; [Tab] leaves the list.
     * - **Edit mode** (toggled by [F2] or [F7]) - [Tab] walks through the interactive elements
     *   inside items (buttons, links, inputs, checkboxes, etc.) and continues into the next item.
     *
     * #### Basic Navigation
     * The `ui5-list` provides advanced keyboard handling for navigation between items.
     * When an item is focused the user can use the following keyboard shortcuts:
     *
     * - [Up] or [Down] - Navigates up and down the items
     * - [Home] - Navigates to first item
     * - [End] - Navigates to the last item
     * - [Tab] or [Shift] + [Tab] - Moves focus out of the list, to the next/previous control in the tab chain
     *
     * The user can use the following keyboard shortcuts to perform actions (such as select, delete),
     * when the `selectionMode` property is in use:
     *
     * - [Space] - Select an item (if `type` is 'Active') when `selectionMode` is selection
     * - [Delete] - Delete an item if `selectionMode` property is `Delete`
     *
     * #### Edit Mode - Reaching Interactive Elements Inside Items
     * Interactive elements inside a list item (buttons, links, inputs, etc.) are not reached
     * by [Tab] from navigation mode. To activate them, the user first enters edit mode.
     *
     * - [F2] - While focus is on an item, moves focus to the first interactive element inside it.
     *   While focus is on an interactive element, moves focus back to the item level.
     *   Unlike [F7], [F2] does not remember the previous position — it always lands on the first interactive element.
     * - [F7] - While focus is on an item, moves focus to the last remembered internal element
     *   (or to the first interactive element if none is remembered).
     *   While focus is on an interactive element, saves its position and moves focus back to the item level.
     * - [Tab] or [Shift] + [Tab] - While in edit mode, moves focus through the interactive
     *   elements within an item, then continues into the next/previous item's interactive elements,
     *   and exits the list after the last/first element.
     * - [Up] or [Down] - While focus is on an interactive element inside an item, moves focus
     *   to the element at the same index in the previous/next item. Items with no interactive
     *   elements are skipped, and boundaries of `ui5-li-group` are crossed.
     *
     * **Note:** In `selectionMode="Delete"`, the per-item delete button is reachable through
     * the edit-mode [Tab] flow described above, in addition to the [Delete] shortcut.
     *
     * #### Fast Navigation
     * This component provides a build in fast navigation group which can be used via [F6] / [Shift] + [F6] / [Ctrl] + [Alt/Option] / [Down] or [Ctrl] + [Alt/Option] + [Up].
     * In order to use this functionality, you need to import the following module:
     * `import "@ui5/webcomponents-base/dist/features/F6Navigation.js"`
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/List.js";`
     *
     * `import "@ui5/webcomponents/dist/ListItemStandard.js";` (for `ui5-li`)
     *
     * `import "@ui5/webcomponents/dist/ListItemCustom.js";` (for `ui5-li-custom`)
     *
     * `import "@ui5/webcomponents/dist/ListItemGroup.js";` (for `ui5-li-group`)
     * @constructor
     * @extends UI5Element
     * @public
     * @csspart growing-button - Used to style the button, that is used for growing of the component
     * @csspart growing-button-inner - Used to style the button inner element
     * @ui5subcomponent ListItemCustom
     * @ui5subcomponent ListItemGroup
     * @ui5subcomponent ListItemStandard
     */
    let List = List_1 = class List extends webcomponentsBase.b {
        constructor() {
            super();
            /**
             * Determines whether the component is indented.
             * @default false
             * @public
             */
            this.indent = false;
            /**
             * Defines the selection mode of the component.
             * @default "None"
             * @public
             */
            this.selectionMode = "None";
            /**
             * Defines the item separator style that is used.
             * @default "All"
             * @public
             */
            this.separators = "All";
            /**
             * Defines whether the component will have growing capability either by pressing a `More` button,
             * or via user scroll. In both cases `load-more` event is fired.
             *
             * **Restrictions:** `growing="Scroll"` is not supported for Internet Explorer,
             * on IE the component will fallback to `growing="Button"`.
             * @default "None"
             * @since 1.0.0
             * @public
             */
            this.growing = "None";
            /**
             * Defines if the component would display a loading indicator over the list.
             * @default false
             * @public
             * @since 1.0.0
             */
            this.loading = false;
            /**
             * Defines the delay in milliseconds, after which the loading indicator will show up for this component.
             * @default 1000
             * @public
             */
            this.loadingDelay = 1000;
            /**
             * Indicates whether the List header is sticky or not.
             * If stickyHeader is set to true, then whenever you scroll the content or
             * the application, the header of the list will be always visible.
             * @default false
             * @public
             * @since 2.19.0
             */
            this.stickyHeader = false;
            /**
            * Defines additional accessibility attributes on different areas of the component.
            *
            * The accessibilityAttributes object has the following field:
            *
            *  - **growingButton**: `growingButton.name`, `growingButton.description`.
            *
            * The accessibility attributes support the following values:
            *
            * - **name**: Defines the accessible ARIA name of the growing button.
            * Accepts any string.
            *
            * - **description**: Defines the accessible ARIA description of the growing button.
            * Accepts any string.
            *
            * **Note:** The `accessibilityAttributes` property is in an experimental state and is a subject to change.
            * @default {}
            * @public
            * @since 2.13.0
            */
            this.accessibilityAttributes = {};
            /**
             * Defines the accessible role of the component.
             * @public
             * @default "List"
             * @since 1.0.0
             */
            this.accessibleRole = "List";
            /**
             * Defines if the entire list is in view port.
             * @private
             */
            this._inViewport = false;
            /**
             * Defines the active state of the `More` button.
             * @private
             */
            this._loadMoreActive = false;
            /**
             * Defines the current media query size.
             * @default "S"
             * @private
             */
            this.mediaRange = "S";
            this._startMarkerOutOfView = false;
            this._previouslyFocusedItem = null;
            // Indicates that the List is forwarding the focus before or after the internal ul.
            this._forwardingFocus = false;
            this._itemNavigation = new webcomponentsBase.f$4(this, {
                skipItemsSize: PAGE_UP_DOWN_SIZE, // PAGE_UP and PAGE_DOWN will skip trough 10 items
                navigationMode: webcomponentsBase.r$1.Vertical,
                getItemsCallback: () => this.getEnabledItems(),
            });
            this.handleResizeCallback = this._handleResize.bind(this);
            this._groupCount = 0;
            this._groupItemCount = 0;
            this.onItemFocusedBound = this.onItemFocused.bind(this);
            this.onForwardAfterBound = this.onForwardAfter.bind(this);
            this.onForwardBeforeBound = this.onForwardBefore.bind(this);
            this.onItemTabIndexChangeBound = this.onItemTabIndexChange.bind(this);
            // Initialize the DragAndDropHandler with the necessary configurations
            // The handler will manage the drag and drop operations for the list items.
            this._dragAndDropHandler = new DragAndDropHandler(this, {
                getItems: () => this.items,
                getDropIndicator: () => this.dropIndicatorDOM,
                useOriginalEvent: true,
            });
        }
        /**
         * Returns an array containing the list item instances without the groups in a flat structure.
         * @default []
         * @since 2.0.0
         * @public
         */
        get listItems() {
            return this.getItems();
        }
        _updateAssociatedLabelsTexts() {
            this._associatedDescriptionRefTexts = Input.p(this);
            this._associatedLabelsRefTexts = Input.E(this);
        }
        onEnterDOM() {
            Input.y$1(this, this._updateAssociatedLabelsTexts.bind(this));
            webcomponentsBase.f$3.register(this.getDomRef(), this.handleResizeCallback);
        }
        onExitDOM() {
            Input.T(this);
            this.unobserveListEnd();
            this.unobserveListStart();
            webcomponentsBase.f$3.deregister(this.getDomRef(), this.handleResizeCallback);
        }
        onBeforeRendering() {
            this.detachGroupHeaderEvents();
            this.prepareListItems();
        }
        onAfterRendering() {
            this.attachGroupHeaderEvents();
            if (this.growsOnScroll) {
                this.observeListEnd();
                this.observeListStart();
            }
            else {
                this.unobserveListEnd();
                this.unobserveListStart();
            }
            if (this.grows) {
                this.checkListInViewport();
            }
        }
        attachGroupHeaderEvents() {
            // events fired by the group headers are not bubbling through the shadow
            // dom of the groups because of capture: false of the custom events
            this.getItems().forEach(item => {
                if (item.hasAttribute("ui5-li-group-header")) {
                    item.addEventListener("ui5-_focused", this.onItemFocusedBound);
                    item.addEventListener("ui5-forward-after", this.onForwardAfterBound);
                    item.addEventListener("ui5-forward-before", this.onForwardBeforeBound);
                }
            });
        }
        detachGroupHeaderEvents() {
            this.getItems().forEach(item => {
                if (item.hasAttribute("ui5-li-group-header")) {
                    item.removeEventListener("ui5-_focused", this.onItemFocusedBound);
                    item.removeEventListener("ui5-forward-after", this.onForwardAfterBound);
                    item.removeEventListener("ui5-forward-before", this.onForwardBeforeBound);
                }
            });
        }
        getFocusDomRef() {
            return this._itemNavigation._getCurrentItem();
        }
        get shouldRenderH1() {
            return !this.header.length && this.headerText;
        }
        get headerID() {
            return `${this._id}-header`;
        }
        get modeLabelID() {
            return `${this._id}-modeLabel`;
        }
        get listEndDOM() {
            return this.shadowRoot.querySelector(".ui5-list-end-marker");
        }
        get listStartDOM() {
            return this.shadowRoot.querySelector(".ui5-list-start-marker");
        }
        get dropIndicatorDOM() {
            return this.shadowRoot.querySelector("[ui5-drop-indicator]");
        }
        get hasData() {
            return this.getItems().length !== 0;
        }
        get showBusyIndicatorOverlay() {
            return !this.growsWithButton && this.loading;
        }
        get showNoDataText() {
            return !this.hasData && this.noDataText;
        }
        get isDelete() {
            return this.selectionMode === ListSelectionMode.Delete;
        }
        get isSingleSelect() {
            return [
                ListSelectionMode.Single,
                ListSelectionMode.SingleStart,
                ListSelectionMode.SingleEnd,
                ListSelectionMode.SingleAuto,
            ].includes(this.selectionMode);
        }
        get isMultiple() {
            return this.selectionMode === ListSelectionMode.Multiple;
        }
        get ariaLabelledBy() {
            if (this.accessibleNameRef || this.accessibleName) {
                return undefined;
            }
            const ids = [];
            if (this.isMultiple || this.isSingleSelect || this.isDelete) {
                ids.push(this.modeLabelID);
            }
            if (this.shouldRenderH1) {
                ids.push(this.headerID);
            }
            return ids.length ? ids.join(" ") : undefined;
        }
        get ariaLabelTxt() {
            return this._associatedLabelsRefTexts || Input.A(this);
        }
        get ariaDescriptionText() {
            const parts = [];
            if (this.accessibleRole === ListAccessibleRole.List && this._hasInteractiveItems) {
                parts.push(this.defaultAriaDescriptionText);
            }
            const externalDescription = this._associatedDescriptionRefTexts || Input.L(this);
            if (externalDescription) {
                parts.push(externalDescription);
            }
            const groupDescription = this._getDescriptionForGroups();
            if (groupDescription) {
                parts.push(groupDescription);
            }
            return parts.join(" ");
        }
        get defaultAriaDescriptionText() {
            return List_1.i18nBundle.getText(Input.LIST_ROLE_DESCRIPTION);
        }
        get _hasInteractiveItems() {
            if (this.selectionMode === ListSelectionMode.Delete) {
                return true;
            }
            return this.getItems().some(item => {
                if (item.getAttribute("type") === "Detail") {
                    return true;
                }
                if (isInstanceOfListItemCustom(item)) {
                    return item._hasFocusableElements();
                }
                return false;
            });
        }
        get growingButtonAriaLabel() {
            return this.accessibilityAttributes.growingButton?.name;
        }
        get growingButtonAriaLabelledBy() {
            return this.accessibilityAttributes.growingButton?.name ? undefined : `${this._id}-growingButton-text`;
        }
        get growingButtonAriaDescribedBy() {
            return this.accessibilityAttributes.growingButton?.description ? `${this._id}-growingButton-description` : undefined;
        }
        hasGrowingComponent() {
            if (this.growsOnScroll) {
                return this._startMarkerOutOfView;
            }
            return this.growsWithButton;
        }
        _getDescriptionForGroups() {
            let description = "";
            if (this._groupCount > 0) {
                if (this.accessibleRole === ListAccessibleRole.List) {
                    description = List_1.i18nBundle.getText(Input.LIST_ROLE_LIST_GROUP_DESCRIPTION, this._groupCount, this._groupItemCount);
                }
                else if (this.accessibleRole === ListAccessibleRole.ListBox) {
                    description = List_1.i18nBundle.getText(Input.LIST_ROLE_LISTBOX_GROUP_DESCRIPTION, this._groupCount);
                }
            }
            return description;
        }
        get ariaLabelModeText() {
            if (this.hasData) {
                if (this.isMultiple) {
                    return List_1.i18nBundle.getText(Input.ARIA_LABEL_LIST_MULTISELECTABLE);
                }
                if (this.isSingleSelect) {
                    return List_1.i18nBundle.getText(Input.ARIA_LABEL_LIST_SELECTABLE);
                }
                if (this.isDelete) {
                    return List_1.i18nBundle.getText(Input.ARIA_LABEL_LIST_DELETABLE);
                }
            }
            return "";
        }
        get grows() {
            return this.growing !== ListGrowingMode.None;
        }
        get growsOnScroll() {
            return this.growing === ListGrowingMode.Scroll;
        }
        get growsWithButton() {
            return this.growing === ListGrowingMode.Button;
        }
        get _growingButtonText() {
            return this.growingButtonText || List_1.i18nBundle.getText(Input.LOAD_MORE_TEXT);
        }
        get listAccessibleRole() {
            return Input.n(this.accessibleRole);
        }
        get noDataItemRole() {
            return LIST_ACCESSIBLE_ROLE_TO_ITEM_ROLE[this.accessibleRole] || "listitem";
        }
        get classes() {
            return {
                root: {
                    "ui5-list-root": true,
                },
            };
        }
        prepareListItems() {
            const slottedItems = this.getItemsForProcessing();
            const inheritedItemRole = LIST_ACCESSIBLE_ROLE_TO_ITEM_ROLE[this.accessibleRole];
            slottedItems.forEach((item, key) => {
                const isLastChild = key === slottedItems.length - 1;
                const showBottomBorder = this.separators === ListSeparator.All
                    || (this.separators === ListSeparator.Inner && !isLastChild);
                if (item.hasConfigurableMode) {
                    item._selectionMode = this.selectionMode;
                    item._inheritedAccessibleRole = inheritedItemRole;
                }
                item.hasBorder = showBottomBorder;
                item.mediaRange = this.mediaRange;
            });
        }
        async observeListEnd() {
            await webcomponentsBase.w();
            this.getEndIntersectionObserver().observe(this.listEndDOM);
        }
        unobserveListEnd() {
            if (this._endIntersectionObserver) {
                this._endIntersectionObserver.disconnect();
                this._endIntersectionObserver = null;
            }
        }
        async observeListStart() {
            await webcomponentsBase.w();
            this.getStartIntersectionObserver().observe(this.listStartDOM);
        }
        unobserveListStart() {
            if (this._startIntersectionObserver) {
                this._startIntersectionObserver.disconnect();
                this._startIntersectionObserver = null;
            }
        }
        onEndIntersection(entries) {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    u(this.loadMore.bind(this), INFINITE_SCROLL_DEBOUNCE_RATE);
                }
            });
        }
        onStartIntersection(entries) {
            entries.forEach(entry => {
                this._startMarkerOutOfView = !entry.isIntersecting;
            });
        }
        /*
        * ITEM SELECTION BASED ON THE CURRENT MODE
        */
        onSelectionRequested(e) {
            const previouslySelectedItems = this.getSelectedItems();
            let selectionChange = false;
            if (this.selectionMode !== ListSelectionMode.None && this[`handle${this.selectionMode}`]) {
                selectionChange = this[`handle${this.selectionMode}`](e.detail.item, !!e.detail.selected);
            }
            if (selectionChange) {
                const changePrevented = !this.fireDecoratorEvent("selection-change", {
                    selectedItems: this.getSelectedItems(),
                    previouslySelectedItems,
                    selectionComponentPressed: e.detail.selectionComponentPressed,
                    targetItem: e.detail.item,
                    key: e.detail.key,
                });
                if (changePrevented) {
                    this._revertSelection(previouslySelectedItems);
                }
                else if (this.selectionMode !== ListSelectionMode.Delete) {
                    const item = e.detail.item;
                    const selectedText = item.selected
                        ? List_1.i18nBundle.getText(Input.LIST_ITEM_SELECTED)
                        : List_1.i18nBundle.getText(Input.LIST_ITEM_NOT_SELECTED);
                    Input.v(selectedText);
                }
            }
        }
        handleSingle(item) {
            if (item.selected) {
                return false;
            }
            this.deselectSelectedItems();
            item.selected = true;
            return true;
        }
        handleSingleStart(item) {
            return this.handleSingle(item);
        }
        handleSingleEnd(item) {
            return this.handleSingle(item);
        }
        handleSingleAuto(item) {
            return this.handleSingle(item);
        }
        handleMultiple(item, selected) {
            item.selected = selected;
            return true;
        }
        handleDelete(item) {
            this.fireDecoratorEvent("item-delete", { item });
            return true;
        }
        deselectSelectedItems() {
            this.getSelectedItems().forEach(item => { item.selected = false; });
        }
        getSelectedItems() {
            return this.getItems().filter(item => item.selected);
        }
        getEnabledItems() {
            return this.getItems().filter(item => item._focusable);
        }
        getItems() {
            // drill down when we see ui5-li-group and get the items
            const items = [];
            const slottedItems = this.getSlottedNodes("items");
            let groupCount = 0;
            let groupItemCount = 0;
            slottedItems.forEach(item => {
                if (isInstanceOfListItemGroup(item)) {
                    const groupItems = [item.groupHeaderItem, ...item.items.filter(listItem => listItem.assignedSlot)].filter(Boolean);
                    items.push(...groupItems);
                    groupCount++;
                    // subtract group itself for proper group header item count
                    groupItemCount += groupItems.length - 1;
                }
                else if (hasListItems(item)) {
                    item.assignedSlot && items.push(...item.listItems);
                }
                else {
                    item.assignedSlot && items.push(item);
                }
            });
            this._groupCount = groupCount;
            this._groupItemCount = groupItemCount;
            return items;
        }
        getItemsForProcessing() {
            return this.getItems();
        }
        _revertSelection(previouslySelectedItems) {
            this.getItems().forEach((item) => {
                const oldSelection = previouslySelectedItems.indexOf(item) !== -1;
                const multiSelectCheckBox = item.shadowRoot.querySelector(".ui5-li-multisel-cb");
                const singleSelectRadioButton = item.shadowRoot.querySelector(".ui5-li-singlesel-radiobtn");
                item.selected = oldSelection;
                if (multiSelectCheckBox) {
                    multiSelectCheckBox.checked = oldSelection;
                }
                else if (singleSelectRadioButton) {
                    singleSelectRadioButton.checked = oldSelection;
                }
            });
        }
        _onkeydown(e) {
            if (webcomponentsBase.n$4(e)) {
                this._handleEnd();
                e.preventDefault();
                return;
            }
            if (webcomponentsBase.M(e)) {
                this._handleHome();
                return;
            }
            // Handle Arrow Up/Down navigation between internal elements
            const isArrowKey = webcomponentsBase.P(e) || webcomponentsBase._(e);
            const listItem = this._getClosestListItem(e.target);
            if (listItem?._isFocusOnInternalElement() && isArrowKey) {
                const offset = webcomponentsBase.P(e) ? -1 : 1;
                if (this._navigateToAdjacentItem(listItem, offset)) {
                    e.preventDefault();
                    return;
                }
            }
            if (webcomponentsBase._(e)) {
                this._handleDown(e);
                return;
            }
            if (webcomponentsBase.C(e)) {
                this._moveItem(e.target, e);
                return;
            }
            if (webcomponentsBase.x(e)) {
                this._handleTabNext(e);
            }
            if (webcomponentsBase.io(e)) {
                this._handleF7(e);
            }
        }
        _handleF7(e) {
            const listItem = this._getClosestListItem(e.target);
            if (!listItem || !listItem._hasFocusableElements()) {
                return;
            }
            const listItemDomRef = listItem.getFocusDomRef();
            const activeElement = webcomponentsBase.t();
            e.preventDefault();
            e.stopPropagation(); // Prevent Tokenizer's F7 handler from undoing the focus change set by this handler.
            if (activeElement === listItemDomRef) {
                listItem._editMode = true;
                listItem._focusInternalElement(this._lastFocusedElementIndex ?? 0);
                this._lastFocusedElementIndex = listItem._getFocusedElementIndex();
            }
            else {
                this._lastFocusedElementIndex = listItem._getFocusedElementIndex();
                listItem._editMode = false;
                listItemDomRef.focus();
            }
        }
        _getClosestListItem(element) {
            const listItem = element.closest("[ui5-li], [ui5-li-custom]");
            return listItem;
        }
        _moveItem(item, e) {
            if (!item || !item.movable) {
                return;
            }
            const closestPositions = k(this.items, item, e);
            if (!closestPositions.length) {
                return;
            }
            e.preventDefault();
            const acceptedPosition = closestPositions.find(({ element, placement }) => {
                return !this.fireDecoratorEvent("move-over", {
                    originalEvent: e,
                    source: {
                        element: item,
                    },
                    destination: {
                        element,
                        placement,
                    },
                });
            });
            if (acceptedPosition) {
                this.fireDecoratorEvent("move", {
                    originalEvent: e,
                    source: {
                        element: item,
                    },
                    destination: {
                        element: acceptedPosition.element,
                        placement: acceptedPosition.placement,
                    },
                });
                item.focus();
            }
        }
        _onLoadMoreKeydown(e) {
            if (webcomponentsBase.A(e)) {
                e.preventDefault();
                this._loadMoreActive = true;
            }
            if (webcomponentsBase.b$1(e)) {
                this._onLoadMoreClick();
                this._loadMoreActive = true;
            }
            if (webcomponentsBase.x(e)) {
                this.focusAfterElement();
            }
            if (webcomponentsBase.P(e)) {
                this._handleLodeMoreUp(e);
                return;
            }
            if (webcomponentsBase.V(e)) {
                if (this.getPreviouslyFocusedItem()) {
                    this.focusPreviouslyFocusedItem();
                }
                else {
                    this.focusFirstItem();
                }
                e.preventDefault();
            }
        }
        _onLoadMoreKeyup(e) {
            if (webcomponentsBase.A(e)) {
                this._onLoadMoreClick();
            }
            this._loadMoreActive = false;
        }
        _onLoadMoreMousedown() {
            this._loadMoreActive = true;
        }
        _onLoadMoreMouseup() {
            this._loadMoreActive = false;
        }
        _onLoadMoreClick() {
            this.loadMore();
        }
        _handleLodeMoreUp(e) {
            const growingButton = this.getGrowingButton();
            if (growingButton === e.target) {
                const items = this.getItems();
                const lastItem = items[items.length - 1];
                this.focusItem(lastItem);
                e.preventDefault();
                e.stopImmediatePropagation();
            }
        }
        checkListInViewport() {
            this._inViewport = n(this.getDomRef());
        }
        loadMore() {
            if (this.hasGrowingComponent()) {
                this.fireDecoratorEvent("load-more");
            }
        }
        _handleResize() {
            this.checkListInViewport();
            const width = this.getBoundingClientRect().width;
            this.mediaRange = webcomponentsBase.i$1.getCurrentRange(webcomponentsBase.i$1.RANGESETS.RANGE_4STEPS, width);
        }
        /*
        * KEYBOARD SUPPORT
        */
        _handleTabNext(e) {
            t$1(e.target);
            {
                return;
            }
        }
        _handleHome() {
            if (!this.growsWithButton) {
                return;
            }
            this.focusFirstItem();
        }
        _handleEnd() {
            if (!this.growsWithButton) {
                return;
            }
            if (this._shouldFocusGrowingButton()) {
                this.focusGrowingButton();
            }
        }
        _handleDown(e) {
            if (this._shouldFocusGrowingButton()) {
                this.focusGrowingButton();
                e.preventDefault();
            }
        }
        _navigateToAdjacentItem(listItem, offset) {
            const targetInternalElementIndex = listItem?._getFocusedElementIndex();
            if (targetInternalElementIndex === undefined || targetInternalElementIndex === -1) {
                return false;
            }
            const allItems = this.getItems().filter(node => {
                return "hasConfigurableMode" in node && node.hasConfigurableMode
                    && node._hasFocusableElements();
            });
            const itemIndex = allItems.indexOf(listItem) + offset;
            const nextNode = allItems[itemIndex];
            if (!nextNode) {
                return false;
            }
            nextNode._editMode = listItem._editMode;
            const focusedIndex = nextNode._focusInternalElement(targetInternalElementIndex);
            if (focusedIndex !== undefined) {
                this._lastFocusedElementIndex = focusedIndex;
            }
            return true;
        }
        _onfocusin(e) {
            const target = t$1(e.target);
            // If the focusin event does not origin from one of the 'triggers' - ignore it.
            if (!this.isForwardElement(target)) {
                return;
            }
            // The focus arrives in the List for the first time.
            // If there is selected item - focus it or focus the first item.
            if (!this.getPreviouslyFocusedItem()) {
                if (this.growsWithButton && this.isForwardAfterElement(target)) {
                    this.focusGrowingButton();
                }
                else {
                    this.focusFirstItem();
                }
                e.stopImmediatePropagation();
                return;
            }
            // The focus returns to the List,
            // focus the first selected item or the previously focused element.
            if (!this.getForwardingFocus()) {
                if (this.growsWithButton && this.isForwardAfterElement(target)) {
                    this.focusGrowingButton();
                    e.stopImmediatePropagation();
                    return;
                }
                this.focusPreviouslyFocusedItem();
            }
            e.stopImmediatePropagation();
            this.setForwardingFocus(false);
        }
        _ondragenter(e) {
            this._dragAndDropHandler.ondragenter(e);
        }
        _ondragleave(e) {
            this._dragAndDropHandler.ondragleave(e);
        }
        _ondragover(e) {
            this._dragAndDropHandler.ondragover(e);
        }
        _ondrop(e) {
            this._dragAndDropHandler.ondrop(e);
        }
        isForwardElement(element) {
            const elementId = element.id;
            const beforeElement = this.getBeforeElement();
            if (this._id === elementId || (beforeElement && beforeElement.id === elementId)) {
                return true;
            }
            return this.isForwardAfterElement(element);
        }
        isForwardAfterElement(element) {
            const elementId = element.id;
            const afterElement = this.getAfterElement();
            return afterElement && afterElement.id === elementId;
        }
        onItemTabIndexChange(e) {
            e.stopPropagation();
            const target = e.target;
            this._itemNavigation.setCurrentItem(target);
        }
        onItemFocused(e) {
            const target = e.target;
            e.stopPropagation();
            this._itemNavigation.setCurrentItem(target);
            this.fireDecoratorEvent("item-focused", { item: target });
            if (this.selectionMode === ListSelectionMode.SingleAuto && !target.isInactiveSelectable) {
                const detail = {
                    item: target,
                    selectionComponentPressed: false,
                    selected: true,
                    key: e.detail.key,
                };
                this.onSelectionRequested({ detail });
            }
        }
        onItemPress(e) {
            const pressedItem = e.detail.item;
            // if InactiveSelectable - don't fire the public "item-click" event
            // we fall through to the selection code below
            const isInactiveSelectable = pressedItem.isInactiveSelectable;
            if (!isInactiveSelectable && !this.fireDecoratorEvent("item-click", { item: pressedItem })) {
                return;
            }
            if (this.selectionMode !== ListSelectionMode.Delete) {
                const detail = {
                    item: pressedItem,
                    selectionComponentPressed: false,
                    selected: !pressedItem.selected,
                    key: e.detail.key,
                };
                this.onSelectionRequested({ detail });
            }
        }
        // This is applicable to NotificationListItem
        onItemClose(e) {
            const target = e.target;
            const shouldFireItemClose = target?.hasAttribute("ui5-li-notification") || target?.hasAttribute("ui5-li-notification-group");
            if (shouldFireItemClose) {
                this.fireDecoratorEvent("item-close", { item: e.detail?.item });
            }
        }
        onItemToggle(e) {
            if (!e.target?.isListItemBase) {
                return;
            }
            const item = e.detail?.item;
            if (!item) {
                return;
            }
            this.fireDecoratorEvent("item-toggle", { item });
        }
        onForwardBefore(e) {
            const listItem = e.target;
            if (listItem.hasConfigurableMode && listItem._editMode) {
                const allItems = this.getItems().filter(node => {
                    return "hasConfigurableMode" in node && node.hasConfigurableMode
                        && node._hasFocusableElements();
                });
                const currentIndex = allItems.indexOf(listItem);
                const prevItem = currentIndex > 0 ? allItems[currentIndex - 1] : undefined;
                if (prevItem) {
                    prevItem._editMode = true;
                    const focusables = prevItem._getFocusableElements();
                    prevItem._focusInternalElement(focusables.length - 1);
                    this._lastFocusedElementIndex = focusables.length - 1;
                    this.setPreviouslyFocusedItem(prevItem);
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                listItem._editMode = false;
            }
            this.setPreviouslyFocusedItem(listItem);
            this.focusBeforeElement();
            e.stopPropagation();
        }
        onForwardAfter(e) {
            const listItem = e.target;
            if (listItem.hasConfigurableMode && listItem._editMode) {
                const allItems = this.getItems().filter(node => {
                    return "hasConfigurableMode" in node && node.hasConfigurableMode
                        && node._hasFocusableElements();
                });
                const currentIndex = allItems.indexOf(listItem);
                const nextItem = currentIndex >= 0 && currentIndex < allItems.length - 1
                    ? allItems[currentIndex + 1] : undefined;
                if (nextItem) {
                    nextItem._editMode = true;
                    nextItem._focusInternalElement(0);
                    this._lastFocusedElementIndex = 0;
                    this.setPreviouslyFocusedItem(nextItem);
                    e.preventDefault();
                    e.stopPropagation();
                    return;
                }
                listItem._editMode = false;
            }
            this.setPreviouslyFocusedItem(listItem);
            if (!this.growsWithButton) {
                this.focusAfterElement();
            }
            else {
                this.focusGrowingButton();
                e.preventDefault();
            }
            e.stopPropagation();
        }
        focusBeforeElement() {
            this.setForwardingFocus(true);
            this.getBeforeElement().focus();
        }
        focusAfterElement() {
            this.setForwardingFocus(true);
            this.getAfterElement().focus();
        }
        focusGrowingButton() {
            const growingBtn = this.getGrowingButton();
            if (growingBtn) {
                growingBtn.focus();
            }
        }
        _shouldFocusGrowingButton() {
            if (!this.growsWithButton) {
                return false;
            }
            const items = this.getItems();
            const lastIndex = items.length - 1;
            const currentIndex = this._itemNavigation._currentIndex;
            return currentIndex !== -1 && currentIndex === lastIndex;
        }
        getGrowingButton() {
            return this.shadowRoot.querySelector(`[id="${this._id}-growing-btn"]`);
        }
        /**
         * Focuses the first list item and sets its tabindex to "0" via the ItemNavigation
         * @protected
         */
        focusFirstItem() {
            // only enabled items are focusable
            const firstItem = this.getFirstItem(x => x._focusable);
            if (firstItem) {
                firstItem.focus();
            }
        }
        focusPreviouslyFocusedItem() {
            const previouslyFocusedItem = this.getPreviouslyFocusedItem();
            if (previouslyFocusedItem) {
                previouslyFocusedItem.focus();
            }
        }
        focusFirstSelectedItem() {
            // only enabled items are focusable
            const firstSelectedItem = this.getFirstItem(x => x.selected && x._focusable);
            if (firstSelectedItem) {
                firstSelectedItem.focus();
            }
        }
        /**
         * Focuses a list item and sets its tabindex to "0" via the ItemNavigation
         * @protected
         * @param item
         */
        focusItem(item) {
            this._itemNavigation.setCurrentItem(item);
            item.focus();
        }
        onFocusRequested(e) {
            setTimeout(() => {
                this.setPreviouslyFocusedItem(e.target);
                this.focusPreviouslyFocusedItem();
            }, 0);
        }
        setForwardingFocus(forwardingFocus) {
            this._forwardingFocus = forwardingFocus;
        }
        getForwardingFocus() {
            return this._forwardingFocus;
        }
        setPreviouslyFocusedItem(item) {
            this._previouslyFocusedItem = item;
        }
        getPreviouslyFocusedItem() {
            return this._previouslyFocusedItem;
        }
        getFirstItem(filter) {
            const slottedItems = this.getItems();
            let firstItem = null;
            if (!filter) {
                return slottedItems.length ? slottedItems[0] : null;
            }
            for (let i = 0; i < slottedItems.length; i++) {
                if (filter(slottedItems[i])) {
                    firstItem = slottedItems[i];
                    break;
                }
            }
            return firstItem;
        }
        getAfterElement() {
            if (!this._afterElement) {
                this._afterElement = this.shadowRoot.querySelector(`[id="${this._id}-after"]`);
            }
            return this._afterElement;
        }
        getBeforeElement() {
            if (!this._beforeElement) {
                this._beforeElement = this.shadowRoot.querySelector(`[id="${this._id}-before"]`);
            }
            return this._beforeElement;
        }
        getEndIntersectionObserver() {
            if (!this._endIntersectionObserver) {
                this._endIntersectionObserver = new IntersectionObserver(this.onEndIntersection.bind(this), {
                    root: null, // null means the viewport
                    rootMargin: "0px",
                    threshold: 1.0,
                });
            }
            return this._endIntersectionObserver;
        }
        getStartIntersectionObserver() {
            if (!this._startIntersectionObserver) {
                this._startIntersectionObserver = new IntersectionObserver(this.onStartIntersection.bind(this), {
                    root: null, // null means the viewport
                    rootMargin: "0px",
                    threshold: 1.0,
                });
            }
            return this._startIntersectionObserver;
        }
    };
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "headerText", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "footerText", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Boolean })
    ], List.prototype, "indent", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "selectionMode", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "noDataText", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "separators", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "growing", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "growingButtonText", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Boolean })
    ], List.prototype, "loading", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Number })
    ], List.prototype, "loadingDelay", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Boolean })
    ], List.prototype, "stickyHeader", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "accessibleName", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Object })
    ], List.prototype, "accessibilityAttributes", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "accessibleNameRef", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "accessibleDescription", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "accessibleDescriptionRef", void 0);
    __decorate$2([
        webcomponentsBase.s({ noAttribute: true })
    ], List.prototype, "_associatedDescriptionRefTexts", void 0);
    __decorate$2([
        webcomponentsBase.s({ noAttribute: true })
    ], List.prototype, "_associatedLabelsRefTexts", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "accessibleRole", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Boolean })
    ], List.prototype, "_inViewport", void 0);
    __decorate$2([
        webcomponentsBase.s({ type: Boolean })
    ], List.prototype, "_loadMoreActive", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], List.prototype, "mediaRange", void 0);
    __decorate$2([
        webcomponentsBase.d({
            type: HTMLElement,
            "default": true,
            invalidateOnChildChange: true,
        })
    ], List.prototype, "items", void 0);
    __decorate$2([
        webcomponentsBase.d()
    ], List.prototype, "header", void 0);
    __decorate$2([
        Input.i("@ui5/webcomponents")
    ], List, "i18nBundle", void 0);
    List = List_1 = __decorate$2([
        webcomponentsBase.m({
            tag: "ui5-list",
            fastNavigation: true,
            renderer: Input.y,
            template: ListTemplate,
            styles: [
                listCss,
            ],
        })
        /**
         * Fired when an item is activated, unless the item's `type` property
         * is set to `Inactive`.
         *
         * **Note**: This event is not triggered by interactions with selection components such as the checkboxes and radio buttons,
         * associated with non-default `selectionMode` values, or if any other **interactive** component
         * (such as a button or input) within the list item is directly clicked.
         * @param {HTMLElement} item The clicked item.
         * @public
         */
        ,
        Input.l("item-click", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired when the `Close` button of any item is clicked
         *
         * **Note:** This event is only applicable to list items that can be closed (such as notification list items),
         * not to be confused with `item-delete`.
         * @param {HTMLElement} item the item about to be closed.
         * @public
         * @since 1.0.0
         */
        ,
        Input.l("item-close", {
            bubbles: true,
        })
        /**
         * Fired when the `Toggle` button of any item is clicked.
         *
         * **Note:** This event is only applicable to list items that can be toggled (such as notification group list items).
         * @param {HTMLElement} item the toggled item.
         * @public
         * @since 1.0.0
         */
        ,
        Input.l("item-toggle", {
            bubbles: true,
        })
        /**
         * Fired when the Delete button of any item is pressed.
         *
         * **Note:** A Delete button is displayed on each item,
         * when the component `selectionMode` property is set to `Delete`.
         * @param {HTMLElement} item the deleted item.
         * @public
         */
        ,
        Input.l("item-delete", {
            bubbles: true,
        })
        /**
         * Fired when selection is changed by user interaction
         * in `Single`, `SingleStart`, `SingleEnd` and `Multiple` selection modes.
         * @param {Array<ListItemBase>} selectedItems An array of the selected items.
         * @param {Array<ListItemBase>} previouslySelectedItems An array of the previously selected items.
         * @public
         */
        ,
        Input.l("selection-change", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired when the user scrolls to the bottom of the list.
         *
         * **Note:** The event is fired when the `growing='Scroll'` property is enabled.
         * @public
         * @since 1.0.0
         */
        ,
        Input.l("load-more", {
            bubbles: true,
        })
        /**
         * @private
         */
        ,
        Input.l("item-focused", {
            bubbles: true,
        })
        /**
         * Fired when a movable list item is moved over a potential drop target during a dragging operation.
         *
         * If the new position is valid, prevent the default action of the event using `preventDefault()`.
         * @param {object} source Contains information about the moved element under `element` property.
         * @param {object} destination Contains information about the destination of the moved element. Has `element` and `placement` properties.
         * @public
         * @since 2.0.0
         */
        ,
        Input.l("move-over", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired when a movable list item is dropped onto a drop target.
         *
         * **Note:** `move` event is fired only if there was a preceding `move-over` with prevented default action.
         * @param {object} source Contains information about the moved element under `element` property.
         * @param {object} destination Contains information about the destination of the moved element. Has `element` and `placement` properties.
         * @public
         */
        ,
        Input.l("move", {
            bubbles: true,
        })
    ], List);
    List.define();
    const hasListItems = (item) => {
        return "hasListItems" in item && item.hasListItems;
    };

    const name$3 = "full-screen";
    const pathData$3 = "m10.204 5.204 3.937-4.188h-3.625c-.292 0-.458-.146-.5-.438 0-.354.167-.541.5-.562h4.5c.292 0 .531.099.719.297.187.198.281.443.281.734v4.469c0 .354-.167.542-.5.562a.674.674 0 0 1-.344-.171.462.462 0 0 1-.156-.36v-3.75l-4.062 4.125a.512.512 0 0 1-.375.156c-.167 0-.292-.041-.375-.125-.209-.291-.209-.541 0-.75ZM.016 10.579c0-.355.167-.542.5-.563.125.02.24.078.344.172a.462.462 0 0 1 .156.36v3.687L5.08 10.11a.512.512 0 0 1 .375-.156c.166 0 .291.041.375.124.229.271.229.521 0 .75l-4.157 4.188h3.844c.292 0 .458.146.5.438 0 .354-.167.541-.5.562h-4.5a.947.947 0 0 1-.719-.297 1.027 1.027 0 0 1-.28-.734v-4.406Zm8 3.437h6v-6h1v6c0 .27-.094.505-.281.703a.947.947 0 0 1-.719.297h-6v-1Zm-6-13h6v1h-6v6h-1v-6c0-.292.1-.531.297-.719a.988.988 0 0 1 .703-.281Z";
    const ltr$3 = false;
    const accData$3 = Input.ICON_FULL_SCREEN;
    const viewBox$3 = "0 0 17 17";
    const collection$3 = "SAP-icons-v4";
    const packageName$3 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$3, { pathData: pathData$3, ltr: ltr$3, viewBox: viewBox$3, accData: accData$3, collection: collection$3, packageName: packageName$3 });

    const name$2 = "full-screen";
    const pathData$2 = "M4.926 9.99a.75.75 0 0 1 1.06-.02.752.752 0 0 1 .021 1.062l-3.33 3.466h1.575a.75.75 0 0 1 0 1.502H.75a.75.75 0 0 1-.75-.75v-3.5a.75.75 0 1 1 1.5 0v1.808l3.426-3.567Zm9.323-.98a.75.75 0 0 1 .75.75v2.503a2.752 2.752 0 0 1-2.75 2.753H9.752a.75.75 0 0 1 0-1.502h2.499c.69 0 1.25-.56 1.25-1.251V9.76a.75.75 0 0 1 .75-.75ZM6.252 1a.75.75 0 0 1 0 1.502h-2.5c-.69 0-1.25.56-1.25 1.25v2.503a.75.75 0 1 1-1.5 0V3.754A2.755 2.755 0 0 1 3.753 1h2.5Zm9-1.001a.75.75 0 0 1 .749.75v3.5a.75.75 0 1 1-1.5 0V2.444L11.076 6.01a.75.75 0 1 1-1.081-1.04l3.33-3.467h-1.577a.75.75 0 0 1 0-1.502h3.502Z";
    const ltr$2 = false;
    const accData$2 = Input.ICON_FULL_SCREEN;
    const viewBox$2 = "0 0 16 16";
    const collection$2 = "SAP-icons-v5";
    const packageName$2 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$2, { pathData: pathData$2, ltr: ltr$2, viewBox: viewBox$2, accData: accData$2, collection: collection$2, packageName: packageName$2 });

    const name$1 = "exit-full-screen";
    const pathData$1 = "M9.977 4.99V.593c0-.354.166-.541.498-.562a.67.67 0 0 1 .342.172.461.461 0 0 1 .156.358v3.68L15.082.157A.51.51 0 0 1 15.455 0a.58.58 0 0 1 .374.125c.228.27.228.52 0 .748l-4.203 4.148h3.83c.29 0 .456.146.497.437 0 .354-.166.54-.498.562h-4.482a.942.942 0 0 1-.716-.297 1.026 1.026 0 0 1-.28-.733ZM.17 15.127l4.171-4.117H.514c-.29 0-.457-.146-.498-.437 0-.353.166-.54.498-.561h4.482c.29 0 .53.098.716.296.187.198.28.442.28.733v4.398c0 .353-.166.54-.498.561a.67.67 0 0 1-.342-.171.461.461 0 0 1-.156-.36v-3.68L.918 15.845A.509.509 0 0 1 .545 16a.578.578 0 0 1-.374-.125c-.228-.27-.228-.52 0-.748Zm13.79-1.123V8.016h.996v5.988c0 .27-.093.504-.28.702a.942.942 0 0 1-.716.296H7.984v-.998h5.977ZM2.008 8.016h-.996V2.027c0-.29.098-.53.295-.717a.983.983 0 0 1 .7-.28h5.977v.997H2.008v5.989Z";
    const ltr$1 = false;
    const accData$1 = Input.ICON_EXIT_FULL_SCREEN;
    const viewBox$1 = "0 0 16 16";
    const collection$1 = "SAP-icons-v4";
    const packageName$1 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$1, { pathData: pathData$1, ltr: ltr$1, viewBox: viewBox$1, accData: accData$1, collection: collection$1, packageName: packageName$1 });

    const name = "exit-full-screen";
    const pathData = "M5.254 10.003a.75.75 0 0 1 .75.75v3.503a.75.75 0 0 1-1.5 0V12.64l-3.23 3.146a.75.75 0 1 1-1.046-1.074l3.293-3.209H1.758a.75.75 0 0 1 0-1.5h3.496Zm8.996-1a.75.75 0 0 1 .75.75v2.5a2.75 2.75 0 0 1-2.75 2.75h-2.5a.75.75 0 0 1 0-1.5h2.5c.69 0 1.25-.56 1.25-1.25v-2.5a.75.75 0 0 1 .75-.75Zm-8-8a.75.75 0 0 1 0 1.5h-2.5c-.69 0-1.25.56-1.25 1.25v2.5a.75.75 0 0 1-1.5 0v-2.5a2.75 2.75 0 0 1 2.75-2.75h2.5Zm8.46-.776a.75.75 0 1 1 1.073 1.046l-3.146 3.23h1.615a.75.75 0 0 1 0 1.5H10.75a.75.75 0 0 1-.75-.75V1.757a.75.75 0 0 1 1.5 0v1.764L14.71.227Z";
    const ltr = false;
    const accData = Input.ICON_EXIT_FULL_SCREEN;
    const viewBox = "0 0 16 16";
    const collection = "SAP-icons-v5";
    const packageName = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name, { pathData, ltr, viewBox, accData, collection, packageName });

    function DialogTemplate() {
        return Input.PopupTemplate.call(this, {
            beforeContent,
            afterContent,
        });
    }
    function beforeContent() {
        return (Input.jsx(Input.Fragment, { children: !!this._displayHeader &&
                Input.jsxs("div", { class: "ui5-popup-header-root", id: "ui5-popup-header", role: "region", "aria-label": this._headerAriaLabel, onMouseDown: this._onDragMouseDown, onDblClick: this._showFullscreenButton ? this._onHeaderDblClick : undefined, part: "header", children: [this.hasValueState &&
                            Input.jsx(Input.Icon, { class: "ui5-dialog-value-state-icon", name: this._dialogStateIcon }), this.header.length ?
                            Input.jsx("slot", { name: "header" })
                            :
                                Input.jsx(Input.Title, { level: "H1", id: "ui5-popup-header-text", class: "ui5-popup-header-text", children: this.headerText }), this._showFullscreenButton &&
                            Input.jsx(exports.Button, { class: "ui5-dialog-fullscreen-btn", icon: this._fullscreenButtonIcon, design: "Transparent", tooltip: this._fullscreenButtonTooltip, accessibleName: this._fullscreenButtonTooltip, accessibilityAttributes: this._fullscreenButtonAccessibilityAttributes, onClick: this._toggleFullscreen })] }) }));
    }
    function afterContent() {
        return (Input.jsxs(Input.Fragment, { children: [!!this.footer.length &&
                    Input.jsx("div", { class: "ui5-popup-footer-root", role: "region", "aria-label": this._footerAriaLabel, part: "footer", children: Input.jsx("slot", { name: "footer" }) }), this._showResizeHandle &&
                    Input.jsx("div", { class: "ui5-popup-resize-handle", onMouseDown: this._onResizeMouseDown, title: this._resizeHandleTooltip, children: Input.jsx(Input.Icon, { name: Input.resizeCorner }) }), this._movable &&
                    Input.jsxs(Input.Fragment, { children: [Input.jsx("span", { id: `${this._id}-dragResizeHandler`, class: "ui5-popup-drag-resize-handler ui5-hidden-text", tabIndex: this._dragResizeHandleTabIndex, role: "img", "aria-roledescription": this._dragResizeHandleAriaRoleDescription, "aria-label": this._dragResizeHandleAriaLabel, "aria-describedby": this._dragResizeHandleAriaDescribedBy, onKeyDown: this._onDragOrResizeKeyDown }), this.ariaDescribedByHandlerText &&
                                Input.jsx("span", { id: `${this._id}-descr`, "aria-hidden": "true", class: "ui5-hidden-text", children: this.ariaDescribedByHandlerText }), this.dialogAriaDescribedByText &&
                                Input.jsx("span", { id: `${this._id}-dialog-descr`, "aria-hidden": "true", class: "ui5-hidden-text", children: this.dialogAriaDescribedByText })] })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var dialogCSS = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host{min-width:min(20rem,90vw);min-height:min(6rem,90vh);max-height:94%;max-width:90%;flex-direction:column;box-shadow:var(--sapContent_Shadow3);border-radius:var(--sapElement_BorderCornerRadius)}:host([stretch]){width:90%;height:94%}:host([stretch][on-phone]){width:100%;height:100%;max-height:100%;max-width:100%;border-radius:0;min-width:0}:host([draggable]) .ui5-popup-header-root,:host([draggable]) ::slotted([slot="header"]){cursor:move}:host([draggable]) .ui5-popup-header-root *:not(.ui5-dialog-fullscreen-btn){cursor:auto}:host([draggable]) .ui5-popup-root{user-select:text}::slotted([slot="header"]){max-width:100%}.ui5-popup-root{display:flex;flex-direction:column;max-width:100vw}.ui5-popup-header-root{position:relative}.ui5-popup-header-root:before{content:"";position:absolute;inset-block-start:auto;inset-block-end:0;inset-inline-start:0;inset-inline-end:0;height:var(--_ui5_dialog_header_state_line_height);background:var(--sapObjectHeader_BorderColor)}:host([state="Negative"]) .ui5-popup-header-root:before{background:var(--sapErrorBorderColor)}:host([state="Information"]) .ui5-popup-header-root:before{background:var(--sapInformationBorderColor)}:host([state="Positive"]) .ui5-popup-header-root:before{background:var(--sapSuccessBorderColor)}:host([state="Critical"]) .ui5-popup-header-root:before{background:var(--sapWarningBorderColor)}.ui5-dialog-value-state-icon{margin-inline-end:.5rem;flex-shrink:0}:host([state="Negative"]) .ui5-dialog-value-state-icon{color:var(--sapNegativeElementColor)}:host([state="Information"]) .ui5-dialog-value-state-icon{color:var(--sapInformativeElementColor)}:host([state="Positive"]) .ui5-dialog-value-state-icon{color:var(--sapPositiveElementColor)}:host([state="Critical"]) .ui5-dialog-value-state-icon{color:var(--sapCriticalElementColor)}.ui5-popup-header-root{outline:none}.ui5-popup-drag-resize-handler:focus{outline:none}.ui5-popup-root:has(.ui5-popup-drag-resize-handler:focus):before{content:"";position:absolute;inset:var(--_ui5_dialog_focus_outline_offset);border:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);border-radius:var(--sapElement_BorderCornerRadius);pointer-events:none;z-index:5}:host([resizable]) .ui5-popup-root:has(.ui5-popup-drag-resize-handler:focus):before{border-end-end-radius:var(--_ui5_dialog_resizable_bottom_right_radius)}:host([stretch]) .ui5-popup-content{width:100%;height:100%}:host(:not([header-text])[_show-fullscreen-button]) .ui5-popup-header-root{justify-content:flex-end}:host([header-text][_show-fullscreen-button]) .ui5-popup-header-root{justify-content:space-between}.ui5-popup-header-root{gap:.5rem}.ui5-popup-content{min-height:var(--_ui5_dialog_content_min_height);flex:1 1 auto}.ui5-popup-resize-handle{position:absolute;bottom:-.5rem;inset-inline-end:-.5rem;cursor:var(--_ui5_dialog_resize_cursor);width:1.5rem;height:1.5rem;border-radius:50%}.ui5-popup-resize-handle [ui5-icon]{color:var(--sapButton_Lite_TextColor)}.ui5-popup-header-text{min-width:0;justify-content:flex-start}:host([on-phone]) .ui5-dialog-fullscreen-btn{display:none}:host::backdrop{background-color:var(--_ui5_popup_block_layer_background);opacity:var(--_ui5_popup_block_layer_opacity)}.ui5-block-layer{display:block}
`;

    var __decorate$1 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Dialog_1;
    /**
     * Defines the step size at which this component would change by when being dragged or resized with the keyboard.
     */
    const STEP_SIZE = 16;
    const FULLSCREEN_BUTTON_ACCESSIBILITY_ATTRIBUTES = {
        ariaKeyShortcuts: "Shift+Ctrl+F",
    };
    /**
     * Defines the icons corresponding to the dialog's state.
     */
    const ICON_PER_STATE = {
        [Input.o.Negative]: "error",
        [Input.o.Critical]: "alert",
        [Input.o.Positive]: "sys-enter-2",
        [Input.o.Information]: "information",
    };
    /**
     * @class
     * ### Overview
     * The `ui5-dialog` component is used to temporarily display some information in a
     * size-limited window in front of the regular app screen.
     * It is used to prompt the user for an action or a confirmation.
     * The `ui5-dialog` interrupts the current app processing as it is the only focused UI element and
     * the main screen is dimmed/blocked.
     * The dialog combines concepts known from other technologies where the windows have
     * names such as dialog box, dialog window, pop-up, pop-up window, alert box, or message box.
     *
     * The `ui5-dialog` is modal, which means that a user action is required before it is possible to return to the parent window.
     * To open multiple dialogs, each dialog element should be separate in the markup. This will ensure the correct modal behavior. Avoid nesting dialogs within each other.
     * The content of the `ui5-dialog` is fully customizable.
     *
     * ### Structure
     * A `ui5-dialog` consists of a header, content, and a footer for action buttons.
     * The `ui5-dialog` is usually displayed at the center of the screen.
     * Its position can be changed by the user. To enable this, you need to set the property `draggable` accordingly.

     *
     * ### Responsive Behavior
     * The `stretch` property can be used to stretch the `ui5-dialog` to full screen. For better usability, it's recommended to stretch the dialog to full screen on phone devices.
     *
     * **Note:** When a `ui5-bar` is used in the header or in the footer, you should remove the default dialog's paddings.
     *
     * For more information see the sample "Bar in Header/Footer".

     * ### Keyboard Handling
     *
     * #### Basic Navigation
     * When the `ui5-dialog` has the `draggable` property set to `true`, the user can move the dialog
     * with the following keyboard shortcuts:
     *
     * - [Up] or [Down] arrow keys - Move the dialog up/down.
     * - [Left] or [Right] arrow keys - Move the dialog left/right.
     *
     * #### Resizing
     * When the `ui5-dialog` has the `resizable` property set to `true`, the user can change the size of the dialog
     * with the following keyboard shortcuts:
     *
     * - [Shift] + [Up] or [Down] - Decrease/Increase the height of the dialog.
     * - [Shift] + [Left] or [Right] - Decrease/Increase the width of the dialog.
     *
     * #### Fullscreen
     * When the `ui5-dialog` has the `showFullscreenButton` property set to `true`, the user can toggle fullscreen mode
     * with the following keyboard shortcut:
     *
     * - [Shift] + [Ctrl] + [F] - Toggle fullscreen mode.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Dialog";`
     *
     * @constructor
     * @extends Popup
     * @public
     * @csspart header - Used to style the header of the component
     * @csspart content - Used to style the content of the component
     * @csspart footer - Used to style the footer of the component
     */
    let Dialog = Dialog_1 = class Dialog extends Input.Popup {
        constructor() {
            super();
            /**
             * Determines if the dialog will be stretched to full screen on mobile. On desktop,
             * the dialog will be stretched to approximately 90% of the viewport.
             *
             * **Note:** For better usability of the component it is recommended to set this property to "true" when the dialog is opened on phone.
             * @default false
             * @public
             */
            this.stretch = false;
            /**
             * Determines whether the component is draggable.
             * If this property is set to true, the Dialog will be draggable by its header.
             *
             * **Note:** The component can be draggable only in desktop mode.
             *
             * **Note:** This property overrides the default HTML "draggable" attribute native behavior.
             * When "draggable" is set to true, the native browser "draggable"
             * behavior is prevented and only the Dialog custom logic ("draggable by its header") works.
             * @default false
             * @since 1.0.0
             * @public
             */
            this.draggable = false;
            /**
             * Configures the component to be resizable.
             * If this property is set to true, the Dialog will have a resize handle in its bottom right corner in LTR languages.
             * In RTL languages, the resize handle will be placed in the bottom left corner.
             *
             * **Note:** The component can be resizable only in desktop mode.
             *
             * **Note:** Upon resizing, externally defined height and width styling will be ignored.
             * @default false
             * @since 1.0.0
             * @public
             */
            this.resizable = false;
            /**
             * Defines whether a fullscreen toggle button is shown in the dialog header.
             * When pressed, it toggles the `stretch` property.
             * The fullscreen button is not available on phone devices.
             *
             * **Note:** The fullscreen button is not available on phone devices,
             * nor when a custom header slot is provided — the application is expected
             * to render its own toggle inside the custom header in those cases.
             * @default false
             * @since 2.25.0
             * @public
             */
            this.showFullscreenButton = false;
            /**
             * Defines the state of the `Dialog`.
             *
             * **Note:** If `"Negative"` and `"Critical"` states is set, it will change the
             * accessibility role to "alertdialog", if the accessibleRole property is set to `"Dialog"`.
             * @default "None"
             * @public
             * @since 1.0.0
             */
            this.state = "None";
            /**
             * @private
             */
            this._showFullscreenButton = false;
            this._draggedOrResized = false;
            this._dragHandlerRegistered = false;
            this._fullscreenKeydownHandlerRegistered = false;
            this._revertSize = () => {
                Object.assign(this.style, {
                    top: "",
                    left: "",
                    width: "",
                    height: "",
                });
            };
            this._screenResizeHandler = this._screenResize.bind(this);
            this._dragMouseMoveHandler = this._onDragMouseMove.bind(this);
            this._dragMouseUpHandler = this._onDragMouseUp.bind(this);
            this._resizeMouseMoveHandler = this._onResizeMouseMove.bind(this);
            this._resizeMouseUpHandler = this._onResizeMouseUp.bind(this);
            this._dragStartHandler = this._handleDragStart.bind(this);
            this._fullscreenKeydownHandler = this._onFullscreenKeydown.bind(this);
        }
        static _isHeader(element) {
            return element.classList.contains("ui5-popup-header-root") || element.getAttribute("slot") === "header";
        }
        get isModal() {
            return true;
        }
        get _ariaLabelledBy() {
            let ariaLabelledById;
            if (this.headerText && !this._ariaLabel) {
                ariaLabelledById = "ui5-popup-header-text";
            }
            return ariaLabelledById;
        }
        get effectiveAriaDescribedBy() {
            return this._movable ? `${this._id}-dialog-descr` : undefined;
        }
        get ariaDescribedByIds() {
            return [
                this.ariaDescriptionTextId,
                this.effectiveAriaDescribedBy,
            ].filter(Boolean).join(" ");
        }
        get dialogAriaDescribedByText() {
            if (!this._movable) {
                return "";
            }
            if (this.resizable && this.draggable) {
                return Dialog_1.i18nBundle.getText(Input.DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE_RESIZABLE);
            }
            if (this.draggable) {
                return Dialog_1.i18nBundle.getText(Input.DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE);
            }
            if (this.resizable) {
                return Dialog_1.i18nBundle.getText(Input.DIALOG_ARIA_DESCRIBEDBY_REACH_RESIZABLE);
            }
            return "";
        }
        get ariaDescribedByTextResizable() {
            return Dialog_1.i18nBundle.getText(Input.DIALOG_ARIA_DESCRIBEDBY_RESIZABLE);
        }
        get ariaDescribedByTextDraggable() {
            return Dialog_1.i18nBundle.getText(Input.DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE);
        }
        get ariaDescribedByTextDraggableAndResizable() {
            return Dialog_1.i18nBundle.getText(Input.DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE_RESIZABLE);
        }
        get ariaDescribedByHandlerText() {
            if (this.resizable && this.draggable) {
                return this.ariaDescribedByTextDraggableAndResizable;
            }
            if (this.resizable) {
                return this.ariaDescribedByTextResizable;
            }
            if (this.draggable) {
                return this.ariaDescribedByTextDraggable;
            }
            return "";
        }
        /**
         * Determines if the header should be shown.
         */
        get _displayHeader() {
            return this.header.length || this.headerText || this.draggable || this.resizable || this._showFullscreenButton;
        }
        get _movable() {
            return !this.stretch && this.onDesktop && (this.draggable || this.resizable);
        }
        get _dragResizeHandleTabIndex() {
            return this._movable ? 0 : undefined;
        }
        get _dragResizeHandleAriaLabel() {
            if (!this._movable) {
                return "";
            }
            if (this.resizable && this.draggable) {
                return Dialog_1.i18nBundle.getText(Input.DIALOG_DRAG_AND_RESIZE_HANDLE_ARIA_LABEL);
            }
            if (this.draggable) {
                return Dialog_1.i18nBundle.getText(Input.DIALOG_DRAG_HANDLE_ARIA_LABEL);
            }
            if (this.resizable) {
                return Dialog_1.i18nBundle.getText(Input.DIALOG_RESIZE_HANDLE_ARIA_LABEL);
            }
            return "";
        }
        get _dragResizeHandleAriaRoleDescription() {
            return this._movable ? Dialog_1.i18nBundle.getText(Input.DIALOG_HANDLE_ARIA_ROLEDESCRIPTION) : undefined;
        }
        get _dragResizeHandleAriaDescribedBy() {
            return this._movable ? `${this._id}-descr` : undefined;
        }
        get _showResizeHandle() {
            return this.resizable && this.onDesktop && !this.stretch;
        }
        get _fullscreenButtonIcon() {
            return this.stretch ? "exit-full-screen" : "full-screen";
        }
        get _fullscreenButtonTooltip() {
            return this.stretch
                ? Dialog_1.i18nBundle.getText(Input.DIALOG_FULLSCREEN_RESTORE)
                : Dialog_1.i18nBundle.getText(Input.DIALOG_FULLSCREEN_MAXIMIZE);
        }
        get _fullscreenButtonAccessibilityAttributes() {
            return FULLSCREEN_BUTTON_ACCESSIBILITY_ATTRIBUTES;
        }
        get _resizeHandleTooltip() {
            return this._showResizeHandle ? Dialog_1.i18nBundle.getText(Input.DIALOG_RESIZE_HANDLE_TOOLTIP) : undefined;
        }
        get _minHeight() {
            let minHeight = Number.parseInt(window.getComputedStyle(this.contentDOM).minHeight);
            const header = this._root.querySelector(".ui5-popup-header-root");
            if (header) {
                minHeight += header.offsetHeight;
            }
            const footer = this._root.querySelector(".ui5-popup-footer-root");
            if (footer) {
                minHeight += footer.offsetHeight;
            }
            return minHeight;
        }
        get hasValueState() {
            return this.state !== Input.o.None;
        }
        get _dialogStateIcon() {
            return ICON_PER_STATE[this.state];
        }
        get _role() {
            if (this.accessibleRole === Input.PopupAccessibleRole.None) {
                return undefined;
            }
            if (this.state === Input.o.Negative || this.state === Input.o.Critical) {
                return Input.n(Input.PopupAccessibleRole.AlertDialog);
            }
            return Input.n(this.accessibleRole);
        }
        get _contentRole() {
            return "region";
        }
        get _headerAriaLabel() {
            return Dialog_1.i18nBundle.getText(Input.DIALOG_HEADER_ARIA_LABEL);
        }
        get _contentAriaLabel() {
            return Dialog_1.i18nBundle.getText(Input.DIALOG_CONTENT_ARIA_LABEL);
        }
        get _footerAriaLabel() {
            return Dialog_1.i18nBundle.getText(Input.DIALOG_FOOTER_ARIA_LABEL);
        }
        _show() {
            super._show();
            this._center();
        }
        onBeforeRendering() {
            super.onBeforeRendering();
            this._showFullscreenButton = this.showFullscreenButton && !this.onPhone && !this.header.length;
            this._isRTL = this.effectiveDir === "rtl";
        }
        /**
         * @override
         */
        _resize() {
            super._resize();
            if (!this._draggedOrResized) {
                this._center();
            }
        }
        _screenResize() {
            this._center();
        }
        _attachBrowserEvents() {
            this._attachScreenResizeHandler();
            this._registerDragHandler();
            this._registerFullscreenKeydownHandler();
        }
        _detachBrowserEvents() {
            this._detachScreenResizeHandler();
            this._deregisterDragHandler();
            this._deregisterFullscreenKeydownHandler();
        }
        _attachScreenResizeHandler() {
            if (!this._screenResizeHandlerAttached) {
                window.addEventListener("resize", this._screenResizeHandler);
                this._screenResizeHandlerAttached = true;
            }
        }
        _detachScreenResizeHandler() {
            if (this._screenResizeHandlerAttached) {
                window.removeEventListener("resize", this._screenResizeHandler);
                this._screenResizeHandlerAttached = false; // prevent dialog from repositioning during resizing
            }
        }
        _registerDragHandler() {
            if (!this._dragHandlerRegistered) {
                this.addEventListener("dragstart", this._dragStartHandler);
                this._dragHandlerRegistered = true;
            }
        }
        _deregisterDragHandler() {
            if (this._dragHandlerRegistered) {
                this.removeEventListener("dragstart", this._dragStartHandler);
                this._dragHandlerRegistered = false;
            }
        }
        _registerFullscreenKeydownHandler() {
            if (this.showFullscreenButton && !this._fullscreenKeydownHandlerRegistered) {
                document.addEventListener("keydown", this._fullscreenKeydownHandler);
                this._fullscreenKeydownHandlerRegistered = true;
            }
        }
        _deregisterFullscreenKeydownHandler() {
            if (this._fullscreenKeydownHandlerRegistered) {
                document.removeEventListener("keydown", this._fullscreenKeydownHandler);
                this._fullscreenKeydownHandlerRegistered = false;
            }
        }
        _center() {
            const height = window.innerHeight - this.offsetHeight, width = window.innerWidth - this.offsetWidth;
            Object.assign(this.style, {
                top: `${Math.round(height / 2)}px`,
                left: `${Math.round(width / 2)}px`,
            });
        }
        /**
         * Event handlers
         */
        _toggleFullscreen() {
            if (this.onPhone) {
                return;
            }
            const wasStretched = this.stretch;
            this.stretch = !this.stretch;
            this._revertSize();
            this._draggedOrResized = false;
            if (wasStretched) {
                requestAnimationFrame(() => {
                    if (this.open) {
                        this._center();
                    }
                });
            }
        }
        _onHeaderDblClick(e) {
            const target = e.target;
            const headerRoot = this._root.querySelector(".ui5-popup-header-root");
            if (target !== headerRoot && !target.classList.contains("ui5-popup-header-text")) {
                return;
            }
            this._toggleFullscreen();
        }
        _onFullscreenKeydown(e) {
            if (this.isTopModalPopup && this._showFullscreenButton && this._isFullscreenShortcut(e)) {
                e.preventDefault();
                e.stopImmediatePropagation();
                this._toggleFullscreen();
            }
        }
        _isFullscreenShortcut(e) {
            return (e.key === "f" || e.key === "F") && e.ctrlKey && e.shiftKey && !e.altKey;
        }
        _onDragMouseDown(e) {
            // allow dragging only on the header
            if (!this._movable || !this.draggable || !Dialog_1._isHeader(e.target)) {
                return;
            }
            const { top, left, } = this.getBoundingClientRect();
            const { width, height, } = window.getComputedStyle(this);
            Object.assign(this.style, {
                top: `${top}px`,
                left: `${left}px`,
                width: `${Math.round(Number.parseFloat(width) * 100) / 100}px`,
                height: `${Math.round(Number.parseFloat(height) * 100) / 100}px`,
            });
            this._x = e.clientX;
            this._y = e.clientY;
            this._draggedOrResized = true;
            this._attachMouseDragHandlers();
        }
        _onDragMouseMove(e) {
            e.preventDefault();
            const { clientX, clientY } = e;
            const calcX = this._x - clientX;
            const calcY = this._y - clientY;
            const { left, top, } = this.getBoundingClientRect();
            Object.assign(this.style, {
                left: `${Math.floor(left - calcX)}px`,
                top: `${Math.floor(top - calcY)}px`,
            });
            this._x = clientX;
            this._y = clientY;
        }
        _onDragMouseUp() {
            delete this._x;
            delete this._y;
            this._detachMouseDragHandlers();
        }
        _onDragOrResizeKeyDown(e) {
            if (!this._movable) {
                return;
            }
            const target = e.target;
            if (!target || target.id !== `${this._id}-dragResizeHandler`) {
                return;
            }
            if (this.draggable && [webcomponentsBase.P, webcomponentsBase._, webcomponentsBase.D$2, webcomponentsBase.R$1].some(key => key(e))) {
                this._dragWithEvent(e);
                return;
            }
            if (this.resizable && [webcomponentsBase.O$1, webcomponentsBase.N, webcomponentsBase.h$1, webcomponentsBase.I].some(key => key(e))) {
                this._resizeWithEvent(e);
            }
        }
        _dragWithEvent(e) {
            const { top, left, width, height, } = this.getBoundingClientRect();
            let newPos = 0;
            let posDirection = "top";
            switch (true) {
                case webcomponentsBase.P(e):
                    newPos = top - STEP_SIZE;
                    posDirection = "top";
                    break;
                case webcomponentsBase._(e):
                    newPos = top + STEP_SIZE;
                    posDirection = "top";
                    break;
                case webcomponentsBase.D$2(e):
                    newPos = left - STEP_SIZE;
                    posDirection = "left";
                    break;
                case webcomponentsBase.R$1(e):
                    newPos = left + STEP_SIZE;
                    posDirection = "left";
                    break;
            }
            newPos = Input.m(newPos, 0, posDirection === "left" ? window.innerWidth - width : window.innerHeight - height);
            this.style[posDirection] = `${newPos}px`;
        }
        _resizeWithEvent(e) {
            this._draggedOrResized = true;
            this.addEventListener("ui5-before-close", this._revertSize, { once: true });
            const { top, left } = this.getBoundingClientRect(), style = window.getComputedStyle(this), minWidth = Number.parseFloat(style.minWidth), maxWidth = window.innerWidth - left, maxHeight = window.innerHeight - top;
            let width = Number.parseFloat(style.width), height = Number.parseFloat(style.height);
            switch (true) {
                case webcomponentsBase.O$1(e):
                    height -= STEP_SIZE;
                    break;
                case webcomponentsBase.N(e):
                    height += STEP_SIZE;
                    break;
                case webcomponentsBase.h$1(e):
                    width -= STEP_SIZE;
                    break;
                case webcomponentsBase.I(e):
                    width += STEP_SIZE;
                    break;
            }
            width = Input.m(width, minWidth, maxWidth);
            height = Input.m(height, this._minHeight, maxHeight);
            Object.assign(this.style, {
                width: `${width}px`,
                height: `${height}px`,
            });
        }
        _attachMouseDragHandlers() {
            window.addEventListener("mousemove", this._dragMouseMoveHandler);
            window.addEventListener("mouseup", this._dragMouseUpHandler);
        }
        _detachMouseDragHandlers() {
            window.removeEventListener("mousemove", this._dragMouseMoveHandler);
            window.removeEventListener("mouseup", this._dragMouseUpHandler);
        }
        _onResizeMouseDown(e) {
            if (!this._movable || !this.resizable) {
                return;
            }
            e.preventDefault();
            const { top, left, } = this.getBoundingClientRect();
            const { width, height, minWidth, } = window.getComputedStyle(this);
            this._initialX = e.clientX;
            this._initialY = e.clientY;
            this._initialWidth = Number.parseFloat(width);
            this._initialHeight = Number.parseFloat(height);
            this._initialTop = top;
            this._initialLeft = left;
            this._minWidth = Number.parseFloat(minWidth);
            this._cachedMinHeight = this._minHeight;
            Object.assign(this.style, {
                top: `${top}px`,
                left: `${left}px`,
            });
            this._draggedOrResized = true;
            this._attachMouseResizeHandlers();
        }
        _onResizeMouseMove(e) {
            const { clientX, clientY } = e;
            let newWidth, newLeft;
            if (this._isRTL) {
                newWidth = Input.m(this._initialWidth - (clientX - this._initialX), this._minWidth, this._initialLeft + this._initialWidth);
                // check if width is changed to avoid "left" jumping when max width is reached
                Object.assign(this.style, {
                    width: `${newWidth}px`,
                });
                const deltaWidth = newWidth - this.getBoundingClientRect().width;
                const rightEdge = this._initialLeft + this._initialWidth + deltaWidth;
                newLeft = Input.m(rightEdge - newWidth, 0, rightEdge - this._minWidth);
            }
            else {
                newWidth = Input.m(this._initialWidth + (clientX - this._initialX), this._minWidth, window.innerWidth - this._initialLeft);
            }
            const newHeight = Input.m(this._initialHeight + (clientY - this._initialY), this._cachedMinHeight, window.innerHeight - this._initialTop);
            Object.assign(this.style, {
                height: `${newHeight}px`,
                width: `${newWidth}px`,
                left: this._isRTL ? `${newLeft}px` : undefined,
            });
        }
        _onResizeMouseUp() {
            delete this._initialX;
            delete this._initialY;
            delete this._initialWidth;
            delete this._initialHeight;
            delete this._initialTop;
            delete this._initialLeft;
            delete this._minWidth;
            delete this._cachedMinHeight;
            this._detachMouseResizeHandlers();
        }
        _handleDragStart(e) {
            // Only prevent native drag behavior when dragging from the header
            // to allow native drag-and-drop functionality in the dialog content.
            if (this.draggable && e.target instanceof HTMLElement && Dialog_1._isHeader(e.target)) {
                e.preventDefault();
            }
        }
        _attachMouseResizeHandlers() {
            window.addEventListener("mousemove", this._resizeMouseMoveHandler);
            window.addEventListener("mouseup", this._resizeMouseUpHandler);
            this.addEventListener("ui5-before-close", this._revertSize, { once: true });
        }
        _detachMouseResizeHandlers() {
            window.removeEventListener("mousemove", this._resizeMouseMoveHandler);
            window.removeEventListener("mouseup", this._resizeMouseUpHandler);
        }
        async _getFirstFocusableElement() {
            if (this._showFullscreenButton) {
                const firstFocusable = await Input.b(this.contentDOM) || (this.footerDOM ? await Input.b(this.footerDOM) : null);
                return firstFocusable || Input.b(this);
            }
            return Input.b(this);
        }
        /**
         * Overrides Popup's forwardToLast to prioritize the drag/resize handler
         * when Shift+Tab is pressed from the first focusable element.
         * @private
         */
        async forwardToLast() {
            if (this._movable) {
                const dragResizeHandler = this.shadowRoot.querySelector(`#${this._id}-dragResizeHandler`);
                if (dragResizeHandler) {
                    dragResizeHandler.focus();
                    return;
                }
            }
            await super.forwardToLast();
        }
    };
    __decorate$1([
        webcomponentsBase.s()
    ], Dialog.prototype, "headerText", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Dialog.prototype, "stretch", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Dialog.prototype, "draggable", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Dialog.prototype, "resizable", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Dialog.prototype, "showFullscreenButton", void 0);
    __decorate$1([
        webcomponentsBase.s()
    ], Dialog.prototype, "state", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Dialog.prototype, "_showFullscreenButton", void 0);
    __decorate$1([
        webcomponentsBase.d()
    ], Dialog.prototype, "header", void 0);
    __decorate$1([
        webcomponentsBase.d()
    ], Dialog.prototype, "footer", void 0);
    __decorate$1([
        Input.i("@ui5/webcomponents")
    ], Dialog, "i18nBundle", void 0);
    Dialog = Dialog_1 = __decorate$1([
        webcomponentsBase.m({
            tag: "ui5-dialog",
            template: DialogTemplate,
            styles: [
                Input.Popup.styles,
                Input.PopupsCommonCss,
                dialogCSS,
            ],
        })
    ], Dialog);
    Dialog.define();
    var Dialog$1 = Dialog;

    function ResponsivePopoverTemplate() {
        if (!this._isPhone) {
            return Input.PopoverTemplate.call(this);
        }
        return (Input.jsxs(Dialog$1, { "root-element": true, accessibleName: this.accessibleName, accessibleNameRef: this.accessibleNameRef, accessibleDescription: this.accessibleDescription, accessibleDescriptionRef: this.accessibleDescriptionRef, accessibleRole: this.accessibleRole, stretch: true, preventInitialFocus: this.preventInitialFocus, preventFocusRestore: this.preventFocusRestore, initialFocus: this.initialFocus, onBeforeOpen: this._beforeDialogOpen, onOpen: this._afterDialogOpen, onBeforeClose: this._beforeDialogClose, onClose: this._afterDialogClose, exportparts: "content, header, footer", open: this.open, children: [!this._hideHeader && Input.jsx(Input.Fragment, { children: this.header.length ?
                        Input.jsx("slot", { slot: "header", name: "header" })
                        :
                            Input.jsxs("div", { class: this.classes.header, slot: "header", children: [this.headerText &&
                                        Input.jsx(Input.Title, { level: "H1", wrappingType: "None", class: "ui5-popup-header-text ui5-responsive-popover-header-text", children: this.headerText }), !this._hideCloseButton &&
                                        Input.jsx(exports.Button, { icon: Input.decline, design: "Transparent", accessibleName: this._closeDialogAriaLabel, onClick: this._dialogCloseButtonClick })] }) }), Input.jsx("slot", {}), Input.jsx("slot", { slot: "footer", name: "footer" })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => Input.defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => Input.defaultTheme, "host");
    var ResponsivePopoverCss = `:host{min-width:6.25rem;min-height:2rem}:host([on-phone]){display:contents}.ui5-responsive-popover-header{height:var(--_ui5-responsive_popover_header_height);display:flex;justify-content:var(--_ui5_popup_header_prop_header_text_alignment);align-items:center;width:100%}.ui5-responsive-popover-header-text{width:calc(100% - var(--_ui5_button_base_min_width))}.ui5-responsive-popover-header-no-title{justify-content:flex-end}
`;

    var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var ResponsivePopover_1;
    /**
     * @class
     *
     * ### Overview
     * The `ui5-responsive-popover` acts as a Popover on desktop and tablet, while on phone it acts as a Dialog.
     * The component improves tremendously the user experience on mobile.
     *
     * ### Usage
     * Use it when you want to make sure that all the content is visible on any device.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/ResponsivePopover.js";`
     * @constructor
     * @extends Popover
     * @since 1.0.0
     * @public
     * @csspart header - Used to style the header of the component
     * @csspart content - Used to style the content of the component
     * @csspart footer - Used to style the footer of the component
     */
    exports.ResponsivePopover = ResponsivePopover_1 = class ResponsivePopover extends Input.Popover {
        constructor() {
            super();
            /**
             * Defines if only the content would be displayed (without header and footer) in the popover on Desktop.
             * By default both the header and footer would be displayed.
             * @private
             */
            this.contentOnlyOnDesktop = false;
            /**
             * Used internaly for controls which must not have header.
             * @private
             */
            this._hideHeader = false;
            /**
             * Defines whether a close button will be rendered in the header of the component
             * **Note:** If you are using the `header` slot, this property will have no effect
             * @private
             * @default false
             * @since 1.0.0
             */
            this._hideCloseButton = false;
        }
        async openPopup() {
            if (!webcomponentsBase.d$1()) {
                await super.openPopup();
            }
            else if (this._dialog) {
                this._dialog.open = true;
            }
        }
        async _show() {
            if (!webcomponentsBase.d$1()) {
                return super._show();
            }
        }
        handleOpenOnEnterDOM() {
            if (this.open && !webcomponentsBase.d$1()) {
                this.showPopover();
                this.openPopup();
            }
        }
        _dialogCloseButtonClick() {
            this.closePopup();
        }
        /**
         * Closes the popover/dialog.
         * @override
         */
        closePopup(escPressed = false, preventRegistryUpdate = false, preventFocusRestore = false) {
            if (!webcomponentsBase.d$1()) {
                super.closePopup(escPressed, preventRegistryUpdate, preventFocusRestore);
            }
            else {
                this._dialog?.closePopup(escPressed, preventRegistryUpdate, preventFocusRestore);
            }
        }
        toggle(opener) {
            if (this.open) {
                this.closePopup();
                return;
            }
            this.opener = opener;
            this.open = true;
        }
        get classes() {
            const allClasses = super.classes;
            allClasses.header = {
                "ui5-responsive-popover-header": true,
                "ui5-responsive-popover-header-no-title": !this.headerText,
            };
            return allClasses;
        }
        get _dialog() {
            return this.shadowRoot.querySelector("[ui5-dialog]");
        }
        get contentDOM() {
            return webcomponentsBase.d$1() ? this._dialog.contentDOM : super.contentDOM;
        }
        get _isPhone() {
            return webcomponentsBase.d$1();
        }
        get _displayHeader() {
            return (webcomponentsBase.d$1() || !this.contentOnlyOnDesktop) && super._displayHeader;
        }
        get _displayFooter() {
            return webcomponentsBase.d$1() || !this.contentOnlyOnDesktop;
        }
        get _closeDialogAriaLabel() {
            return ResponsivePopover_1.i18nBundle.getText(Input.RESPONSIVE_POPOVER_CLOSE_DIALOG_BUTTON);
        }
        _beforeDialogOpen() {
            this._opened = true;
            this.open = true;
            this.fireDecoratorEvent("before-open");
        }
        _afterDialogOpen() {
            this.fireDecoratorEvent("open");
        }
        _beforeDialogClose(e) {
            this.fireDecoratorEvent("before-close", e.detail);
        }
        _afterDialogClose() {
            this._opened = false;
            this.open = false;
            this.fireDecoratorEvent("close");
        }
        get isModal() {
            if (!webcomponentsBase.d$1()) {
                return super.isModal;
            }
            return this._dialog.isModal;
        }
    };
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], exports.ResponsivePopover.prototype, "contentOnlyOnDesktop", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], exports.ResponsivePopover.prototype, "_hideHeader", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], exports.ResponsivePopover.prototype, "_hideCloseButton", void 0);
    __decorate([
        Input.i("@ui5/webcomponents")
    ], exports.ResponsivePopover, "i18nBundle", void 0);
    exports.ResponsivePopover = ResponsivePopover_1 = __decorate([
        webcomponentsBase.m({
            tag: "ui5-responsive-popover",
            styles: [Input.Popover.styles, ResponsivePopoverCss],
            template: ResponsivePopoverTemplate,
        })
    ], exports.ResponsivePopover);
    exports.ResponsivePopover.define();

    function InputSuggestionsTemplate(hooks) {
        const suggestionsList = hooks?.suggestionsList || defaultSuggestionsList;
        // Mobile header hook - intended only for MultiInput design scenario
        const mobileHeader = hooks?.mobileHeader;
        const valueStateMessage = hooks?.valueStateMessage;
        const valueStateMessageInputIcon = hooks?.valueStateMessageInputIcon;
        return (Input.jsxs(exports.ResponsivePopover, { class: this.classes.popover, hideArrow: true, preventFocusRestore: true, preventInitialFocus: true, placement: "Bottom", horizontalAlign: "Start", tabindex: -1, style: this.styles.suggestionsPopover, onOpen: this._afterOpenPicker, onClose: this._afterClosePicker, onScroll: this._scroll, open: this.open, opener: this, accessibleName: this._popupLabel, children: [this._isPhone &&
                    Input.jsx(Input.Fragment, { children: Input.jsxs("div", { slot: "header", class: "ui5-responsive-popover-header", children: [Input.jsx("div", { class: "row", children: Input.jsx(Input.Title, { level: "H1", wrappingType: "None", class: "ui5-responsive-popover-header-text", children: this._headerTitleText }) }), Input.jsx("div", { class: "row", children: Input.jsxs("div", { class: "input-root-phone native-input-wrapper", children: [Input.jsx(Input.Input, { class: "ui5-input-inner-phone", type: this.inputType, value: this.value, showClearIcon: this.showClearIcon, placeholder: this.placeholder, onInput: this._handleInput }), mobileHeader?.call(this)] }) }), this.hasValueStateMessage &&
                                    Input.jsxs("div", { class: this.classes.popoverValueState, style: this.styles.suggestionPopoverHeader, children: [Input.jsx(Input.Icon, { class: "ui5-input-value-state-message-icon", name: valueStateMessageInputIcon?.call(this) }), this.open && valueStateMessage?.call(this)] })] }) }), !this._isPhone && this.hasValueStateMessage &&
                    Input.jsxs("div", { slot: "header", class: {
                            "ui5-responsive-popover-header": true,
                            ...this.classes.popoverValueState,
                        }, style: this.styles.suggestionPopoverHeader, children: [Input.jsx(Input.Icon, { class: "ui5-input-value-state-message-icon", name: valueStateMessageInputIcon?.call(this) }), this.open && valueStateMessage?.call(this)] }), this.showSuggestions && suggestionsList.call(this), this._isPhone &&
                    Input.jsxs("div", { slot: "footer", class: "ui5-responsive-popover-footer", children: [Input.jsx(exports.Button, { design: "Emphasized", onClick: this._confirmMobileValue, children: this._suggestionsOkButtonText }), Input.jsx(exports.Button, { class: "ui5-responsive-popover-close-btn", design: "Transparent", onClick: this._cancelMobileValue, children: this._suggestionsCancelButtonText })] })] }));
    }
    function defaultSuggestionsList() {
        return (Input.jsx(List, { accessibleRole: ListAccessibleRole.ListBox, separators: this.suggestionSeparators, selectionMode: "Single", onMouseDown: this.onItemMouseDown, onItemClick: this._handleSuggestionItemPress, onSelectionChange: this._handleSelectionChange, children: Input.jsx("slot", {}) }));
    }

    /**
     * A class to manage the `Input` suggestion items.
     * @class
     * @private
     */
    class Suggestions {
        get template() {
            return InputSuggestionsTemplate;
        }
        constructor(component, slotName, highlight, handleFocus) {
            // The component, that the suggestion would plug into.
            this.component = component;
            // Defines the items` slot name.
            this.slotName = slotName;
            // Defines, if the focus will be moved via the arrow keys.
            this.handleFocus = handleFocus;
            // Defines, if the suggestions should highlight.
            this.highlight = highlight;
            // An integer value to store the currently selected item position,
            // that changes due to user interaction.
            this.selectedItemIndex = -1;
        }
        onUp(e, indexOfItem) {
            e.preventDefault();
            const index = !this.isOpened && this._hasValueState && indexOfItem === -1 ? 0 : indexOfItem;
            this._handleItemNavigation(false /* forward */, index);
            return true;
        }
        onDown(e, indexOfItem) {
            e.preventDefault();
            const index = !this.isOpened && this._hasValueState && indexOfItem === -1 ? 0 : indexOfItem;
            this._handleItemNavigation(true /* forward */, index);
            return true;
        }
        onSpace(e) {
            if (this._isItemOnTarget()) {
                e.preventDefault();
                this.onItemSelected(this._selectedItem, true /* keyboardUsed */);
                return true;
            }
            return false;
        }
        onEnter(e) {
            if (this._isGroupItem) {
                e.preventDefault();
                return false;
            }
            if (this._isItemOnTarget()) {
                this.onItemSelected(this._selectedItem, true /* keyboardUsed */);
                return true;
            }
            return false;
        }
        onPageUp(e) {
            e.preventDefault();
            const isItemIndexValid = this.selectedItemIndex - 10 > -1;
            this._moveItemSelection(this.selectedItemIndex, isItemIndexValid ? this.selectedItemIndex -= 10 : this.selectedItemIndex = 0);
            return true;
        }
        onPageDown(e) {
            e.preventDefault();
            const items = this.visibleItems;
            if (!items) {
                return true;
            }
            const lastItemIndex = items.length - 1;
            const isItemIndexValid = this.selectedItemIndex + 10 <= lastItemIndex;
            this._moveItemSelection(this.selectedItemIndex, isItemIndexValid ? this.selectedItemIndex += 10 : this.selectedItemIndex = lastItemIndex);
            return true;
        }
        onHome(e) {
            e.preventDefault();
            this._moveItemSelection(this.selectedItemIndex, this.selectedItemIndex = 0);
            return true;
        }
        onEnd(e) {
            e.preventDefault();
            const lastItemIndex = this._getItems().length - 1;
            if (!lastItemIndex) {
                return true;
            }
            this._moveItemSelection(this.selectedItemIndex, this.selectedItemIndex = lastItemIndex);
            return true;
        }
        onTab() {
            if (this._isItemOnTarget()) {
                this.onItemSelected(this._selectedItem, true);
                return true;
            }
            return false;
        }
        toggle(bToggle, options) {
            const toggle = bToggle !== undefined ? bToggle : !this.isOpened();
            if (toggle) {
                this._getComponent().open = true;
            }
            else {
                this.close(options.preventFocusRestore);
            }
        }
        get _selectedItem() {
            return this._getNonGroupItems().find(item => item.selected);
        }
        _isScrollable() {
            const sc = this._getScrollContainer();
            return sc.offsetHeight < sc.scrollHeight;
        }
        close(preventFocusRestore = false) {
            const selectedItem = this._getItems() && this._getItems()[this.selectedItemIndex];
            this._getComponent().open = false;
            const picker = this._getPicker();
            picker.preventFocusRestore = preventFocusRestore;
            picker.open = false;
            if (selectedItem && selectedItem.focused) {
                selectedItem.focused = false;
            }
        }
        updateSelectedItemPosition(pos) {
            this.selectedItemIndex = pos;
        }
        onItemSelected(selectedItem, keyboardUsed) {
            const item = selectedItem;
            const nonGroupItems = this._getNonGroupItems();
            if (!item) {
                return;
            }
            this.accInfo = {
                isGroup: item.hasAttribute("ui5-suggestion-item-group"),
                currentPos: nonGroupItems.indexOf(item) + 1,
                listSize: nonGroupItems.length,
                itemText: item.text || "",
                additionalText: item.additionalText,
            };
            this._getComponent().onItemSelected(item, keyboardUsed);
            this._getComponent().open = false;
        }
        onItemSelect(item) {
            this._getComponent().onItemSelect(item);
        }
        /* Private methods */
        // Note: Split into two separate handlers
        onItemPress(e) {
            let pressedItem; // SuggestionListItem
            const isPressEvent = e.type === "ui5-item-click";
            // Only use the press e if the item is already selected, in all other cases we are listening for 'ui5-selection-change' from the list
            // Also we have to check if the selection-change is fired by the list's 'item-click' event handling, to avoid double handling on our side
            if ((isPressEvent && !e.detail.item.selected) || (this._handledPress && !isPressEvent)) {
                return;
            }
            if (isPressEvent && e.detail.item.selected) {
                pressedItem = e.detail.item;
                this._handledPress = true;
            }
            else {
                pressedItem = e.detail.selectedItems[0];
            }
            this.onItemSelected(pressedItem, false /* keyboardUsed */);
        }
        _onClose() {
            this._handledPress = false;
        }
        _isItemOnTarget() {
            return this.isOpened() && this.selectedItemIndex !== null && this.selectedItemIndex !== -1 && !this._isGroupItem;
        }
        get _isGroupItem() {
            const items = this._getItems();
            if (!items || !items[this.selectedItemIndex]) {
                return false;
            }
            return items[this.selectedItemIndex].hasAttribute("ui5-suggestion-item-group");
        }
        isOpened() {
            return !!(this._getPicker()?.open);
        }
        _handleItemNavigation(forward, index) {
            this.selectedItemIndex = index;
            if (!this._getItems().length) {
                return;
            }
            if (forward) {
                this._selectNextItem();
            }
            else {
                this._selectPreviousItem();
            }
        }
        _selectNextItem() {
            const itemsCount = this._getItems().length;
            const previousSelectedIdx = this.selectedItemIndex;
            if (previousSelectedIdx !== -1 && previousSelectedIdx + 1 > itemsCount - 1) {
                return;
            }
            this._moveItemSelection(previousSelectedIdx, ++this.selectedItemIndex);
        }
        _selectPreviousItem() {
            const items = this.visibleItems;
            const previousSelectedIdx = this.selectedItemIndex;
            if (previousSelectedIdx === -1 || previousSelectedIdx === null) {
                return;
            }
            if (previousSelectedIdx - 1 < 0) {
                if (items[previousSelectedIdx].hasAttribute("ui5-suggestion-item") || items[previousSelectedIdx].hasAttribute("ui5-suggestion-item-custom")) {
                    items[previousSelectedIdx].selected = false;
                }
                items[previousSelectedIdx].focused = false;
                this.component.focused = true;
                this.component.hasSuggestionItemSelected = false;
                this.component.value = this.component.typedInValue;
                this.selectedItemIndex -= 1;
                return;
            }
            this._moveItemSelection(previousSelectedIdx, --this.selectedItemIndex);
        }
        get visibleItems() {
            return this._getItems().filter(item => !item.hidden);
        }
        _moveItemSelection(previousIdx, nextIdx) {
            const items = this.visibleItems;
            const currentItem = items[nextIdx];
            const previousItem = items[previousIdx];
            const nonGroupItems = this._getNonGroupItems();
            const isGroupItem = currentItem?.hasAttribute("ui5-suggestion-item-group");
            if (!currentItem) {
                return;
            }
            this.component.focused = false;
            const selectedItem = this.visibleItems[this.selectedItemIndex];
            this.accInfo = {
                isGroup: isGroupItem,
                currentPos: items.indexOf(currentItem) + 1,
                itemText: (isGroupItem ? selectedItem.headerText : selectedItem.text) || "",
            };
            if (currentItem.hasAttribute("ui5-suggestion-item") || currentItem.hasAttribute("ui5-suggestion-item-custom")) {
                this.accInfo.additionalText = currentItem.additionalText || "";
                this.accInfo.currentPos = nonGroupItems.indexOf(currentItem) + 1;
                this.accInfo.listSize = nonGroupItems.length;
            }
            if (previousItem) {
                previousItem.focused = false;
            }
            if (previousItem?.hasAttribute("ui5-suggestion-item") || previousItem?.hasAttribute("ui5-suggestion-item-custom")) {
                previousItem.selected = false;
            }
            if (currentItem) {
                currentItem.focused = true;
                if (!isGroupItem) {
                    currentItem.selected = true;
                }
                if (this.handleFocus) {
                    currentItem.focus();
                }
            }
            this.component.hasSuggestionItemSelected = true;
            this.onItemSelect(currentItem);
            if (!this._isItemIntoView(currentItem)) {
                const itemRef = this._isGroupItem ? currentItem.shadowRoot.querySelector("[ui5-li-group-header]") : currentItem;
                this._scrollItemIntoView(itemRef);
            }
        }
        _deselectItems() {
            const items = this._getItems();
            items.forEach(item => {
                if (item.hasAttribute("ui5-suggestion-item") || item.hasAttribute("ui5-suggestion-item-custom")) {
                    item.selected = false;
                }
                item.focused = false;
            });
        }
        _clearItemFocus() {
            const focusedItem = this._getItems().find(item => item.focused);
            if (focusedItem) {
                focusedItem.focused = false;
            }
        }
        _isItemIntoView(item) {
            const rectItem = item.getDomRef().getBoundingClientRect();
            const rectInput = this._getComponent().getDomRef().getBoundingClientRect();
            const windowHeight = (window.innerHeight || document.documentElement.clientHeight);
            let headerHeight = 0;
            if (this._hasValueState) {
                const valueStateHeader = this._getPicker().querySelector("[slot=header]");
                headerHeight = valueStateHeader.getBoundingClientRect().height;
            }
            return (rectItem.top + Suggestions.SCROLL_STEP <= windowHeight) && (rectItem.top >= rectInput.top + headerHeight);
        }
        _scrollItemIntoView(item) {
            item.scrollIntoView({
                behavior: "auto",
                block: "nearest",
                inline: "nearest",
            });
        }
        _getScrollContainer() {
            if (!this._scrollContainer) {
                this._scrollContainer = this._getPicker().shadowRoot.querySelector(".ui5-popup-content");
            }
            return this._scrollContainer;
        }
        /**
         * Returns the items in 1D array.
         *
         */
        _getItems() {
            const suggestionComponent = this._getComponent();
            return suggestionComponent.getSlottedNodes("suggestionItems").flatMap(item => {
                return item.hasAttribute("ui5-suggestion-item-group") ? [item, ...item.items] : [item];
            });
        }
        _getNonGroupItems() {
            return this._getItems().filter(item => !item.hasAttribute("ui5-suggestion-item-group"));
        }
        _getComponent() {
            return this.component;
        }
        _getList() {
            return this._getPicker().querySelector("[ui5-list]");
        }
        _getListWidth() {
            return this._getList()?.offsetWidth;
        }
        _getPicker() {
            return this._getComponent().shadowRoot.querySelector("[ui5-responsive-popover]");
        }
        get itemSelectionAnnounce() {
            if (!this.accInfo) {
                return "";
            }
            if (this.accInfo.isGroup) {
                return `${Suggestions.i18nBundle.getText(Input.LIST_ITEM_GROUP_HEADER)} ${this.accInfo.itemText}`;
            }
            const itemPositionText = Suggestions.i18nBundle.getText(Input.LIST_ITEM_POSITION, this.accInfo.currentPos || 0, this.accInfo.listSize || 0);
            return `${this.accInfo.additionalText} ${itemPositionText}`.trim();
        }
        get _hasValueState() {
            return this.component.hasValueStateMessage;
        }
        _clearSelectedSuggestionAndaccInfo() {
            this.accInfo = undefined;
            this.selectedItemIndex = 0;
        }
    }
    Suggestions.SCROLL_STEP = 60;
    Input.Input.SuggestionsClass = Suggestions;

    var InputSuggestions = /*#__PURE__*/Object.freeze({
        __proto__: null,
        default: Suggestions
    });

    exports.InputSuggestions = InputSuggestions;
    exports.t = t;

}));
