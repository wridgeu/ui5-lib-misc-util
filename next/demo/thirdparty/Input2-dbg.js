sap.ui.define(['require', 'exports', 'demo/util/app/thirdparty/webcomponents'], (function (require, exports, webcomponentsBase) { 'use strict';

    const l$4=(s,e={})=>t=>{Object.prototype.hasOwnProperty.call(t,"metadata")||(t.metadata={});const n=t.metadata;n.events||(n.events={});const a=n.events;a[s]||(e.bubbles=!!e.bubbles,e.cancelable=!!e.cancelable,a[s]=e);};

    var n$3,l$3,t$1,i$3,o$5,r$2,e$2,f$4,c$1,s$1,a$3,h,p$2={},v$2=[],y$2=/acit|ex(?:s|g|n|p|$)|rph|grid|ows|mnc|ntw|ine[ch]|zoo|^ord|itera/i,d$4=Array.isArray;function w(n,l){for(var t in l)n[t]=l[t];return n}function _(n){n&&n.parentNode&&n.parentNode.removeChild(n);}function g$2(l,t,u){var i,o,r,e={};for(r in t)"key"==r?i=t[r]:"ref"==r?o=t[r]:e[r]=t[r];if(arguments.length>2&&(e.children=arguments.length>3?n$3.call(arguments,2):u),"function"==typeof l&&null!=l.defaultProps)for(r in l.defaultProps) void 0===e[r]&&(e[r]=l.defaultProps[r]);return m$3(l,e,i,o,null)}function m$3(n,u,i,o,r){var e={type:n,props:u,key:i,ref:o,__k:null,__:null,__b:0,__e:null,__c:null,constructor:void 0,__v:null==r?++t$1:r,__i:-1,__u:0};return null==r&&null!=l$3.vnode&&l$3.vnode(e),e}function k$1(n){return n.children}function x(n,l){this.props=n,this.context=l;}function C(n,l){if(null==l)return n.__?C(n.__,n.__i+1):null;for(var t;l<n.__k.length;l++)if(null!=(t=n.__k[l])&&null!=t.__e)return t.__e;return "function"==typeof n.type?C(n):null}function S(n){var l,t;if(null!=(n=n.__)&&null!=n.__c){for(n.__e=n.__c.base=null,l=0;l<n.__k.length;l++)if(null!=(t=n.__k[l])&&null!=t.__e){n.__e=n.__c.base=t.__e;break}return S(n)}}function M$1(n){(!n.__d&&(n.__d=true)&&i$3.push(n)&&!P.__r++||o$5!==l$3.debounceRendering)&&((o$5=l$3.debounceRendering)||r$2)(P);}function P(){var n,t,u,o,r,f,c,s;for(i$3.sort(e$2);n=i$3.shift();)n.__d&&(t=i$3.length,o=void 0,f=(r=(u=n).__v).__e,c=[],s=[],u.__P&&((o=w({},r)).__v=r.__v+1,l$3.vnode&&l$3.vnode(o),F(u.__P,o,r,u.__n,u.__P.namespaceURI,32&r.__u?[f]:null,c,null==f?C(r):f,!!(32&r.__u),s),o.__v=r.__v,o.__.__k[o.__i]=o,z(c,o,s),o.__e!=f&&S(o)),i$3.length>t&&i$3.sort(e$2));P.__r=0;}function $(n,l,t,u,i,o,r,e,f,c,s){var a,h,y,d,w,_,g=u&&u.__k||v$2,m=l.length;for(f=I(t,l,g,f),a=0;a<m;a++)null!=(y=t.__k[a])&&(h=-1===y.__i?p$2:g[y.__i]||p$2,y.__i=a,_=F(n,y,h,i,o,r,e,f,c,s),d=y.__e,y.ref&&h.ref!=y.ref&&(h.ref&&V(h.ref,null,y),s.push(y.ref,y.__c||d,y)),null==w&&null!=d&&(w=d),4&y.__u||h.__k===y.__k?f=H$1(y,f,n):"function"==typeof y.type&&void 0!==_?f=_:d&&(f=d.nextSibling),y.__u&=-7);return t.__e=w,f}function I(n,l,t,u){var i,o,r,e,f,c=l.length,s=t.length,a=s,h=0;for(n.__k=[],i=0;i<c;i++)null!=(o=l[i])&&"boolean"!=typeof o&&"function"!=typeof o?(e=i+h,(o=n.__k[i]="string"==typeof o||"number"==typeof o||"bigint"==typeof o||o.constructor==String?m$3(null,o,null,null,null):d$4(o)?m$3(k$1,{children:o},null,null,null):void 0===o.constructor&&o.__b>0?m$3(o.type,o.props,o.key,o.ref?o.ref:null,o.__v):o).__=n,o.__b=n.__b+1,r=null,-1!==(f=o.__i=O(o,t,e,a))&&(a--,(r=t[f])&&(r.__u|=2)),null==r||null===r.__v?(-1==f&&h--,"function"!=typeof o.type&&(o.__u|=4)):f!==e&&(f==e-1?h--:f==e+1?h++:(f>e?h--:h++,o.__u|=4))):o=n.__k[i]=null;if(a)for(i=0;i<s;i++)null!=(r=t[i])&&0==(2&r.__u)&&(r.__e==u&&(u=C(r)),q(r,r));return u}function H$1(n,l,t){var u,i;if("function"==typeof n.type){for(u=n.__k,i=0;u&&i<u.length;i++)u[i]&&(u[i].__=n,l=H$1(u[i],l,t));return l}n.__e!=l&&(l&&n.type&&!t.contains(l)&&(l=C(n)),t.insertBefore(n.__e,l||null),l=n.__e);do{l=l&&l.nextSibling;}while(null!=l&&8===l.nodeType);return l}function O(n,l,t,u){var i=n.key,o=n.type,r=t-1,e=t+1,f=l[t];if(null===f||f&&i==f.key&&o===f.type&&0==(2&f.__u))return t;if(("function"!=typeof o||o===k$1||i)&&u>(null!=f&&0==(2&f.__u)?1:0))for(;r>=0||e<l.length;){if(r>=0){if((f=l[r])&&0==(2&f.__u)&&i==f.key&&o===f.type)return r;r--;}if(e<l.length){if((f=l[e])&&0==(2&f.__u)&&i==f.key&&o===f.type)return e;e++;}}return  -1}function T$2(n,l,t){"-"===l[0]?n.setProperty(l,null==t?"":t):n[l]=null==t?"":"number"!=typeof t||y$2.test(l)?t:t+"px";}function j(n,l,t,u,i){var o,r;n:if("style"===l)if("string"==typeof t)n.style.cssText=t;else {if("string"==typeof u&&(n.style.cssText=u=""),u)for(l in u)t&&l in t||T$2(n.style,l,"");if(t)for(l in t)u&&t[l]===u[l]||T$2(n.style,l,t[l]);}else if("o"===l[0]&&"n"===l[1])o=l!==(l=l.replace(f$4,"$1")),l=l.toLowerCase()in n||"onFocusOut"===l||"onFocusIn"===l?l.toLowerCase().slice(2):l.slice(2),n.l||(n.l={}),n.l[l+o]=t,t?u?t.t=u.t:(t.t=c$1,n.addEventListener(l,o?a$3:s$1,o)):n.removeEventListener(l,o?a$3:s$1,o);else {if("http://www.w3.org/2000/svg"==i)l=l.replace(/xlink(H|:h)/,"h").replace(/sName$/,"s");else if("width"!=l&&"height"!=l&&"href"!=l&&"list"!=l&&"form"!=l&&"tabIndex"!=l&&"download"!=l&&"rowSpan"!=l&&"colSpan"!=l&&"role"!=l&&"popover"!=l&&l in n)try{r=n.tagName&&n.tagName.includes("-"),/*t!==u&&*/(n[l]=null!=t||r?t:"");break n}catch(n){}"function"==typeof t||(null==t||false===t&&"-"!==l[4]?n.removeAttribute(l):n.setAttribute(l,"popover"==l&&1==t?"":t));}}function A$1(n){return function(t){if(this.l){var u=this.l[t.type+n];if(null==t.u)t.u=c$1++;else if(t.u<u.t)return;return u(l$3.event?l$3.event(t):t)}}}function F(n,t,u,i,o,r,e,f,c,s){var a,h,p,v,y,g,m,b,C,S,M,P,I,H,L,O,T,j=t.type;if(void 0!==t.constructor)return null;128&u.__u&&(c=!!(32&u.__u),r=[f=t.__e=u.__e]),(a=l$3.__b)&&a(t);n:if("function"==typeof j)try{if(b=t.props,C="prototype"in j&&j.prototype.render,S=(a=j.contextType)&&i[a.__c],M=a?S?S.props.value:a.__:i,u.__c?m=(h=t.__c=u.__c).__=h.__E:(C?t.__c=h=new j(b,M):(t.__c=h=new x(b,M),h.constructor=j,h.render=B),S&&S.sub(h),h.props=b,h.state||(h.state={}),h.context=M,h.__n=i,p=h.__d=!0,h.__h=[],h._sb=[]),C&&null==h.__s&&(h.__s=h.state),C&&null!=j.getDerivedStateFromProps&&(h.__s==h.state&&(h.__s=w({},h.__s)),w(h.__s,j.getDerivedStateFromProps(b,h.__s))),v=h.props,y=h.state,h.__v=t,p)C&&null==j.getDerivedStateFromProps&&null!=h.componentWillMount&&h.componentWillMount(),C&&null!=h.componentDidMount&&h.__h.push(h.componentDidMount);else {if(C&&null==j.getDerivedStateFromProps&&b!==v&&null!=h.componentWillReceiveProps&&h.componentWillReceiveProps(b,M),!h.__e&&(null!=h.shouldComponentUpdate&&!1===h.shouldComponentUpdate(b,h.__s,M)||t.__v===u.__v)){for(t.__v!==u.__v&&(h.props=b,h.state=h.__s,h.__d=!1),t.__e=u.__e,t.__k=u.__k,t.__k.some(function(n){n&&(n.__=t);}),P=0;P<h._sb.length;P++)h.__h.push(h._sb[P]);h._sb=[],h.__h.length&&e.push(h);break n}null!=h.componentWillUpdate&&h.componentWillUpdate(b,h.__s,M),C&&null!=h.componentDidUpdate&&h.__h.push(function(){h.componentDidUpdate(v,y,g);});}if(h.context=M,h.props=b,h.__P=n,h.__e=!1,I=l$3.__r,H=0,C){for(h.state=h.__s,h.__d=!1,I&&I(t),a=h.render(h.props,h.state,h.context),L=0;L<h._sb.length;L++)h.__h.push(h._sb[L]);h._sb=[];}else do{h.__d=!1,I&&I(t),a=h.render(h.props,h.state,h.context),h.state=h.__s;}while(h.__d&&++H<25);h.state=h.__s,null!=h.getChildContext&&(i=w(w({},i),h.getChildContext())),C&&!p&&null!=h.getSnapshotBeforeUpdate&&(g=h.getSnapshotBeforeUpdate(v,y)),f=$(n,d$4(O=null!=a&&a.type===k$1&&null==a.key?a.props.children:a)?O:[O],t,u,i,o,r,e,f,c,s),h.base=t.__e,t.__u&=-161,h.__h.length&&e.push(h),m&&(h.__E=h.__=null);}catch(n){if(t.__v=null,c||null!=r)if(n.then){for(t.__u|=c?160:128;f&&8===f.nodeType&&f.nextSibling;)f=f.nextSibling;r[r.indexOf(f)]=null,t.__e=f;}else for(T=r.length;T--;)_(r[T]);else t.__e=u.__e,t.__k=u.__k;l$3.__e(n,t,u);}else null==r&&t.__v===u.__v?(t.__k=u.__k,t.__e=u.__e):f=t.__e=N(u.__e,t,u,i,o,r,e,c,s);return (a=l$3.diffed)&&a(t),128&t.__u?void 0:f}function z(n,t,u){for(var i=0;i<u.length;i++)V(u[i],u[++i],u[++i]);l$3.__c&&l$3.__c(t,n),n.some(function(t){try{n=t.__h,t.__h=[],n.some(function(n){n.call(t);});}catch(n){l$3.__e(n,t.__v);}});}function N(t,u,i,o,r,e,f,c,s){var a,h,v,y,w,g,m,b,k=i.props,x=u.props,S=u.type;if("svg"===S?r="http://www.w3.org/2000/svg":"math"===S?r="http://www.w3.org/1998/Math/MathML":r||(r="http://www.w3.org/1999/xhtml"),null!=e)for(a=0;a<e.length;a++)if((w=e[a])&&"setAttribute"in w==!!S&&(S?w.localName===S:3===w.nodeType)){t=w,e[a]=null;break}if(null==t){if(null===S)return document.createTextNode(x);t=document.createElementNS(r,S,x.is&&x),c&&(l$3.__m&&l$3.__m(u,e),c=false),e=null;}if(null===S)k===x||c&&t.data===x||(t.data=x);else {if(e=e&&n$3.call(t.childNodes),k=i.props||p$2,!c&&null!=e)for(k={},a=0;a<t.attributes.length;a++)k[(w=t.attributes[a]).name]=w.value;for(a in k)if(w=k[a],"children"==a);else if("dangerouslySetInnerHTML"==a)v=w;else if(!(a in x)){if("value"==a&&"defaultValue"in x||"checked"==a&&"defaultChecked"in x)continue;j(t,a,null,w,r);}for(a in x)w=x[a],"children"==a?y=w:"dangerouslySetInnerHTML"==a?h=w:"value"==a?g=w:"checked"==a?m=w:c&&"function"!=typeof w||k[a]===w||((a.startsWith("on")||"ref"===a&&"function"==typeof w)&&(b=o[Object.keys(o)[0]])&&(w=w.bind(b.props.value)),j(t,a,w,k[a],r));if(h)c||v&&(h.__html===v.__html||h.__html===t.innerHTML)||(t.innerHTML=h.__html),u.__k=[];else if(v&&(t.innerHTML=""),$(t,d$4(y)?y:[y],u,i,o,"foreignObject"===S?"http://www.w3.org/1999/xhtml":r,e,f,e?e[0]:i.__k&&C(i,0),c,s),null!=e)for(a=e.length;a--;)_(e[a]);c||(a="value","progress"===S&&null==g?t.removeAttribute("value"):void 0!==g&&(g!==t[a]||"progress"===S&&!g||"option"===S&&g!==k[a])&&j(t,a,g,k[a],r),a="checked",void 0!==m&&m!==t[a]&&j(t,a,m,k[a],r));}return t}function V(n,t,u){try{if("function"==typeof n){var i="function"==typeof n.__u;i&&n.__u(),i&&null==t||(n.__u=n(t));}else n.current=t;}catch(n){l$3.__e(n,u);}}function q(n,t,u){var i,o;if(l$3.unmount&&l$3.unmount(n),(i=n.ref)&&(i.current&&i.current!==n.__e||V(i,null,t)),null!=(i=n.__c)){if(i.componentWillUnmount)try{i.componentWillUnmount();}catch(n){l$3.__e(n,t);}i.base=i.__P=null;}if(i=n.__k)for(o=0;o<i.length;o++)i[o]&&q(i[o],t,u||"function"!=typeof n.type);u||_(n.__e),n.__c=n.__=n.__e=void 0;}function B(n,l,t){return this.constructor(n,t)}function D(t,u,i){var o,r,e,f;u===document&&(u=document.documentElement),l$3.__&&l$3.__(t,u),r=(o="function"==typeof i)?null:i&&i.__k||u.__k,e=[],f=[],F(u,t=(!o&&i||u).__k=g$2(k$1,null,[t]),r||p$2,p$2,u.namespaceURI,!o&&i?[i]:r?null:u.firstChild?n$3.call(u.childNodes):null,e,!o&&i?i:r?r.__e:u.firstChild,o,f),z(e,t,f);}function E$1(n,l){D(n,l,E$1);}function J(n,l){var t={__c:l="__cC"+h++,__:n,Consumer:function(n,l){return n.children(l)},Provider:function(n){var t,u;return this.getChildContext||(t=new Set,(u={})[l]=this,this.getChildContext=function(){return u},this.componentWillUnmount=function(){t=null;},this.shouldComponentUpdate=function(n){this.props.value!==n.value&&t.forEach(function(n){n.__e=true,M$1(n);});},this.sub=function(n){t.add(n);var l=n.componentWillUnmount;n.componentWillUnmount=function(){t&&t.delete(n),l&&l.call(n);};}),n.children}};return t.Provider.__=t.Consumer.contextType=t}n$3=v$2.slice,l$3={__e:function(n,l,t,u){for(var i,o,r;l=l.__;)if((i=l.__c)&&!i.__)try{if((o=i.constructor)&&null!=o.getDerivedStateFromError&&(i.setState(o.getDerivedStateFromError(n)),r=i.__d),null!=i.componentDidCatch&&(i.componentDidCatch(n,u||{}),r=i.__d),r)return i.__E=i}catch(l){n=l;}throw n}},t$1=0,x.prototype.setState=function(n,l){var t;t=null!=this.__s&&this.__s!==this.state?this.__s:this.__s=w({},this.state),"function"==typeof n&&(n=n(w({},t),this.props)),n&&w(t,n),null!=n&&this.__v&&(l&&this._sb.push(l),M$1(this));},x.prototype.forceUpdate=function(n){this.__v&&(this.__e=true,n&&this.__h.push(n),M$1(this));},x.prototype.render=k$1,i$3=[],r$2="function"==typeof Promise?Promise.prototype.then.bind(Promise.resolve()):setTimeout,e$2=function(n,l){return n.__v.__b-l.__v.__b},P.__r=0,f$4=/(PointerCapture)$|Capture$/i,c$1=0,s$1=A$1(false),a$3=A$1(true),h=0;

    var f$3=0;function u$3(e,t,n,o,i,u){t||(t={});var a,c,l=t;"ref"in t&&(a=t.ref,delete t.ref);var p={type:e,props:l,key:n,ref:a,__k:null,__:null,__b:0,__e:null,__c:null,constructor:void 0,__v:--f$3,__i:-1,__u:0,__source:i,__self:u};if("function"==typeof e&&(a=e.defaultProps))for(c in a) void 0===l[c]&&(l[c]=a[c]);return l$3.vnode&&l$3.vnode(p),p}

    const l$2=new WeakMap,y$1=(e,r)=>{let t=l$2.get(e);t||(t=J(e),l$2.set(e,t));const m=e.render(),o=u$3(t.Provider,{value:e,children:m});e.__shouldHydrate?(e.shadowRoot?.querySelectorAll("style").forEach(d=>d.remove()),E$1(o,r),e.__shouldHydrate=false):D(o,r);};

    var o$4=(i=>(i.None="None",i.Positive="Positive",i.Critical="Critical",i.Negative="Negative",i.Information="Information",i))(o$4||{});

    const f$2=(t,a,e,o)=>{webcomponentsBase.x(t)&&(e!==a.length-1?(t.stopImmediatePropagation(),t.preventDefault(),a[e+1].focus()):(o.closeValueState(),o.focusInput())),webcomponentsBase.V(t)&&(t.preventDefault(),t.stopImmediatePropagation(),e>0?a[e-1].focus():o.focusInput()),webcomponentsBase.P(t)&&(t.preventDefault(),t.stopImmediatePropagation(),o.isPopoverOpen()&&o.focusInput()),webcomponentsBase._(t)&&(t.preventDefault(),t.stopImmediatePropagation(),o.navigateToItem()),webcomponentsBase.m$1(t)&&(t.preventDefault(),t.stopImmediatePropagation());};

    const i$2=t=>(e,n)=>{e.metadata.i18n||(e.metadata.i18n={}),Object.defineProperty(e,n,{get(){return e.i18nBundles[t]},set(){}}),e.metadata.i18n[n]={bundleName:t,target:e},e.metadata.languageAware=true;};

    const b$1=new WeakMap,o$3=new WeakMap,v$1={attributes:true,childList:true,characterData:true,subtree:true},A=e=>{const t=e;return t.accessibleNameRef?E(e):t.accessibleName?t.accessibleName:void 0},E=e=>{const t=e.accessibleNameRef?.split(" ")??[];let s="";return t.forEach((n,c)=>{const l=m$2(e,n),a=`${l&&l.textContent?l.textContent:""}`;a&&(s+=a,c<t.length-1&&(s+=" "));}),s},f$1=e=>{const t=new Set;u$2(e).forEach(r=>{t.add(r);});const n=e.accessibleNameRef,c=e.accessibleDescriptionRef,l=[n,c].filter(Boolean).join(" ");return (l?l.split(" "):[]).forEach(r=>{const i=m$2(e,r);i&&t.add(i);}),Array.from(t)},u$2=e=>{const t=e.getRootNode().querySelectorAll(`[for="${e.id}"]`);return Array.from(t)},m$2=(e,t)=>e.getRootNode().querySelector(`[id='${t}']`)||document.getElementById(t),M=e=>{const t=[];if(u$2(e).forEach(n=>{const c=n.textContent;c&&t.push(c);}),t.length)return t.join(" ")},k=e=>s=>{const n=s&&s.type==="property"&&s.name==="accessibleNameRef",c=s&&s.type==="property"&&s.name==="accessibleDescriptionRef";if(!n&&!c)return;const l=o$3.get(e);if(!l)return;const a=l.observedElements,r=f$1(e);a.forEach(i=>{r.includes(i)||d$3(l,i);}),r.forEach(i=>{a.includes(i)||(g$1(l,i),l.observedElements.push(i));}),l?.callback();},y=(e,t)=>{if(o$3.has(e))return;const s=f$1(e),n=k(e),c={host:e,observedElements:s,callback:t,invalidationCallback:n};o$3.set(e,c),e.attachInvalidate(n),s.forEach(l=>{g$1(c,l);}),t();},g$1=(e,t)=>{let s=b$1.get(t);if(!s){s={observer:null,callbacks:[]};const n=new MutationObserver(()=>{s.callbacks.forEach(a=>{a();});const l=document.getElementById(t.id);e.host.id===t.getAttribute("for")||l||d$3(e,t);});s.observer=n,n.observe(t,v$1),b$1.set(t,s);}s.callbacks.includes(e.callback)||s.callbacks.push(e.callback);},d$3=(e,t)=>{const s=b$1.get(t);s&&(s.callbacks=s.callbacks.filter(n=>n!==e.callback),s.callbacks.length||(s.observer?.disconnect(),b$1.delete(t))),e.observedElements=e.observedElements.filter(n=>n!==t);},T$1=e=>{const t=o$3.get(e);if(!t)return;[...t.observedElements].forEach(n=>{d$3(t,n);}),e.detachInvalidate(t.invalidationCallback),o$3.delete(e);},L$1=e=>{const t=e;return t.accessibleDescriptionRef?p$1(e):t.accessibleDescription?t.accessibleDescription:void 0},p$1=e=>{const t=e.accessibleDescriptionRef?.split(" ")??[];let s="";return t.forEach((n,c)=>{const l=m$2(e,n),a=`${l&&l.textContent?l.textContent:""}`;a&&(s+=a,c<t.length-1&&(s+=" "));}),s};

    const n$2=t=>{let e=0;return (t.selectionStart||t.selectionStart===0)&&(e=t.selectionDirection==="backward"?t.selectionStart:t.selectionEnd),e},o$2=(t,e)=>{t.selectionStart?(t.focus(),t.setSelectionRange(e,e)):t.focus();};

    /**
     * Different input types.
     * @public
     */
    var InputType;
    (function (InputType) {
        /**
         * Defines a one-line text input field:
         * @public
         */
        InputType["Text"] = "Text";
        /**
         * Used for input fields that must contain an e-mail address.
         * @public
         */
        InputType["Email"] = "Email";
        /**
         * Defines a numeric input field.
         * @public
         */
        InputType["Number"] = "Number";
        /**
         * Defines a password field.
         * @public
         */
        InputType["Password"] = "Password";
        /**
         * Used for input fields that should contain a telephone number.
         * @public
         */
        InputType["Tel"] = "Tel";
        /**
         * Used for input fields that should contain a URL address.
         * @public
         */
        InputType["URL"] = "URL";
        /**
         * Used for input fields that should contain a search term.
         * @since 2.0.0
         * @public
         */
        InputType["Search"] = "Search";
    })(InputType || (InputType = {}));
    var InputType$1 = InputType;

    function o$1(t){let r="";for(const n in t)t[n]&&(r&&(r+=" "),r+=n);return r}

    function g(e,t,o){const n=e.getMetadata().getEvents();Object.keys(t).forEach(s=>{if(s.startsWith("on")){const a=s.slice(2),c=webcomponentsBase.p(a),l=a.charAt(0).toLowerCase()+a.slice(1);let i;c in n?i=c:l in n&&(i=l),i&&s!=="onClick"&&(t[`onui5-${i}`]=t[s],delete t[s]);}});}function isUI5ElementClass(e){return typeof e=="function"&&"getMetadata"in e}function preprocess(e,t,o){let n;return isUI5ElementClass(e)?(n=e.getMetadata().getTag(),g(e,t)):n=e,typeof t.class=="object"&&(t.class=o$1(t.class)),n}

    // eslint-disable-next-line import/extensions
    // eslint-disable-next-line @typescript-eslint/unbound-method
    const old = l$3.vnode;
    l$3.vnode = vnode => {
        const props = vnode.props;
        if (props !== null && typeof props === "object") {
            if (props.class && typeof props.class === "object") ;
        }
        old && old(vnode);
    };
    function Fragment(props, context) {
        return k$1(props);
    }
    function jsx(type, props, key) {
        const tag = preprocess(type, props);
        return u$3(tag, props, key);
    }
    function jsxs(type, props, key) {
        const tag = preprocess(type, props);
        return u$3(tag, props, key);
    }

    function IconTemplate() {
        if (this.hasFontIcon) {
            return (jsx("span", { class: "ui5-icon-root", part: "root", tabindex: this._tabIndex, role: this.effectiveAccessibleRole, "aria-label": this.effectiveAccessibleName, "aria-hidden": this.effectiveAriaHidden, onKeyDown: this._onkeydown, onKeyUp: this._onkeyup, onClick: this._onclick, children: jsx("slot", { name: "fontIcon" }) }));
        }
        return (jsxs("svg", { class: "ui5-icon-root", part: "root", tabindex: this._tabIndex, dir: this._dir, viewBox: this.viewBox, role: this.effectiveAccessibleRole, focusable: "false", preserveAspectRatio: "xMidYMid meet", "aria-label": this.effectiveAccessibleName, "aria-hidden": this.effectiveAriaHidden, xmlns: "http://www.w3.org/2000/svg", onKeyDown: this._onkeydown, onKeyUp: this._onkeyup, onClick: this._onclick, children: [this.hasIconTooltip &&
                    jsxs("title", { id: `${this._id}-tooltip`, children: [" ", this.effectiveAccessibleName, " "] }), jsx("g", { role: "presentation", children: content.call(this) })] }));
    }
    function content() {
        if (this.customTemplate) {
            return this.customTemplate;
        }
        if (this.customTemplateAsString) {
            return jsx("g", { dangerouslySetInnerHTML: { __html: this.customTemplateAsString } });
        }
        return this.pathData.map(path => (jsx("path", { d: path })));
    }

    /**
     * Different Icon modes.
     * @public
     * @since 2.0.0
     */
    var IconMode;
    (function (IconMode) {
        /**
         * Image mode (by default).
         * Configures the component to internally render role="img".
         * @public
         */
        IconMode["Image"] = "Image";
        /**
         * Decorative mode.
         * Configures the component to internally render role="presentation" and aria-hidden="true",
         * making it purely decorative without semantic content or interactivity.
         * @public
         */
        IconMode["Decorative"] = "Decorative";
        /**
         * Interactive mode.
         * Configures the component to internally render role="button".
         * This mode also supports focus and press handling to enhance interactivity.
         * @public
        */
        IconMode["Interactive"] = "Interactive";
    })(IconMode || (IconMode = {}));
    var IconMode$1 = IconMode;

    const ACC_STATE_REQUIRED = { key: "ACC_STATE_REQUIRED", defaultText: "Required" };
    const ACC_STATE_DISABLED = { key: "ACC_STATE_DISABLED", defaultText: "Disabled" };
    const ACC_STATE_READONLY = { key: "ACC_STATE_READONLY", defaultText: "Read Only" };
    const ACC_STATE_EMPTY = { key: "ACC_STATE_EMPTY", defaultText: "Empty" };
    const ACC_STATE_SINGLE_CONTROL = { key: "ACC_STATE_SINGLE_CONTROL", defaultText: "Includes element" };
    const ACC_STATE_MULTIPLE_CONTROLS = { key: "ACC_STATE_MULTIPLE_CONTROLS", defaultText: "Includes elements" };
    const BUSY_INDICATOR_TITLE = { key: "BUSY_INDICATOR_TITLE", defaultText: "Please wait" };
    const BUTTON_ARIA_TYPE_ACCEPT = { key: "BUTTON_ARIA_TYPE_ACCEPT", defaultText: "Positive Action" };
    const BUTTON_ARIA_TYPE_REJECT = { key: "BUTTON_ARIA_TYPE_REJECT", defaultText: "Negative Action" };
    const BUTTON_ARIA_TYPE_EMPHASIZED = { key: "BUTTON_ARIA_TYPE_EMPHASIZED", defaultText: "Default Action" };
    const BUTTON_ARIA_TYPE_ATTENTION = { key: "BUTTON_ARIA_TYPE_ATTENTION", defaultText: "Warning" };
    const BUTTON_BADGE_ONE_ITEM = { key: "BUTTON_BADGE_ONE_ITEM", defaultText: "{0} item" };
    const BUTTON_BADGE_MANY_ITEMS = { key: "BUTTON_BADGE_MANY_ITEMS", defaultText: "{0} items" };
    const BUTTON_ROLE_DESCRIPTION = { key: "BUTTON_ROLE_DESCRIPTION", defaultText: "Button" };
    const LINK_ROLE_DESCRIPTION = { key: "LINK_ROLE_DESCRIPTION", defaultText: "Link" };
    const DELETE = { key: "DELETE", defaultText: "Delete" };
    const EMPTY_INDICATOR_SYMBOL = { key: "EMPTY_INDICATOR_SYMBOL", defaultText: "–" };
    const EMPTY_INDICATOR_ACCESSIBLE_TEXT = { key: "EMPTY_INDICATOR_ACCESSIBLE_TEXT", defaultText: "Empty Value" };
    const EXPANDABLE_TEXT_SHOW_MORE = { key: "EXPANDABLE_TEXT_SHOW_MORE", defaultText: "Show More" };
    const EXPANDABLE_TEXT_SHOW_LESS = { key: "EXPANDABLE_TEXT_SHOW_LESS", defaultText: "Show Less" };
    const EXPANDABLE_TEXT_CLOSE = { key: "EXPANDABLE_TEXT_CLOSE", defaultText: "Close" };
    const EXPANDABLE_TEXT_SHOW_MORE_POPOVER_ARIA_LABEL = { key: "EXPANDABLE_TEXT_SHOW_MORE_POPOVER_ARIA_LABEL", defaultText: "Show the full text" };
    const EXPANDABLE_TEXT_SHOW_LESS_POPOVER_ARIA_LABEL = { key: "EXPANDABLE_TEXT_SHOW_LESS_POPOVER_ARIA_LABEL", defaultText: "Close the popover" };
    const GROUP_HEADER_TEXT = { key: "GROUP_HEADER_TEXT", defaultText: "Group Header" };
    const INPUT_SUGGESTIONS = { key: "INPUT_SUGGESTIONS", defaultText: "Suggestions Available" };
    const INPUT_SUGGESTIONS_TITLE = { key: "INPUT_SUGGESTIONS_TITLE", defaultText: "All Items" };
    const INPUT_SUGGESTIONS_ONE_HIT = { key: "INPUT_SUGGESTIONS_ONE_HIT", defaultText: "1 result available" };
    const INPUT_SUGGESTIONS_MORE_HITS = { key: "INPUT_SUGGESTIONS_MORE_HITS", defaultText: "{0} results are available" };
    const INPUT_SUGGESTIONS_NO_HIT = { key: "INPUT_SUGGESTIONS_NO_HIT", defaultText: "No results" };
    const INPUT_SUGGESTIONS_EXPANDED = { key: "INPUT_SUGGESTIONS_EXPANDED", defaultText: "Expanded" };
    const INPUT_SUGGESTIONS_COLLAPSED = { key: "INPUT_SUGGESTIONS_COLLAPSED", defaultText: "Collapsed" };
    const INPUT_CLEAR_ICON_ACC_NAME = { key: "INPUT_CLEAR_ICON_ACC_NAME", defaultText: "Clear" };
    const INPUT_SUGGESTIONS_OK_BUTTON = { key: "INPUT_SUGGESTIONS_OK_BUTTON", defaultText: "OK" };
    const INPUT_SUGGESTIONS_CANCEL_BUTTON = { key: "INPUT_SUGGESTIONS_CANCEL_BUTTON", defaultText: "Cancel" };
    const LINK_SUBTLE = { key: "LINK_SUBTLE", defaultText: "Subtle" };
    const LINK_EMPHASIZED = { key: "LINK_EMPHASIZED", defaultText: "Emphasized" };
    const LIST_ROLE_DESCRIPTION = { key: "LIST_ROLE_DESCRIPTION", defaultText: "List with interactive items. To move to the content, press F2." };
    const LIST_ITEM_ACTIVE = { key: "LIST_ITEM_ACTIVE", defaultText: "Is Active" };
    const LIST_ITEM_POSITION = { key: "LIST_ITEM_POSITION", defaultText: "List item {0} of {1}" };
    const LIST_ITEM_SELECTED = { key: "LIST_ITEM_SELECTED", defaultText: "Selected" };
    const LIST_ITEM_NOT_SELECTED = { key: "LIST_ITEM_NOT_SELECTED", defaultText: "Not Selected" };
    const LIST_ITEM_GROUP_HEADER = { key: "LIST_ITEM_GROUP_HEADER", defaultText: "Group Header" };
    const LIST_ROLE_LIST_GROUP_DESCRIPTION = { key: "LIST_ROLE_LIST_GROUP_DESCRIPTION", defaultText: "contains {0} sub groups with {1} items" };
    const LIST_ROLE_LISTBOX_GROUP_DESCRIPTION = { key: "LIST_ROLE_LISTBOX_GROUP_DESCRIPTION", defaultText: "contains {0} sub groups" };
    const ARIA_LABEL_LIST_ITEM_CHECKBOX = { key: "ARIA_LABEL_LIST_ITEM_CHECKBOX", defaultText: "Multiple Selection Mode" };
    const ARIA_LABEL_LIST_ITEM_RADIO_BUTTON = { key: "ARIA_LABEL_LIST_ITEM_RADIO_BUTTON", defaultText: "Item Selection." };
    const ARIA_LABEL_LIST_SELECTABLE = { key: "ARIA_LABEL_LIST_SELECTABLE", defaultText: "Contains Selectable Items" };
    const ARIA_LABEL_LIST_MULTISELECTABLE = { key: "ARIA_LABEL_LIST_MULTISELECTABLE", defaultText: "Contains Multi-Selectable Items" };
    const ARIA_LABEL_LIST_DELETABLE = { key: "ARIA_LABEL_LIST_DELETABLE", defaultText: "Contains Deletable Items" };
    const INPUT_AVALIABLE_VALUES = { key: "INPUT_AVALIABLE_VALUES", defaultText: "Available Values" };
    const RESPONSIVE_POPOVER_CLOSE_DIALOG_BUTTON = { key: "RESPONSIVE_POPOVER_CLOSE_DIALOG_BUTTON", defaultText: "Decline" };
    const LOAD_MORE_TEXT = { key: "LOAD_MORE_TEXT", defaultText: "More" };
    const LISTITEMCUSTOM_TYPE_TEXT = { key: "LISTITEMCUSTOM_TYPE_TEXT", defaultText: "List Item" };
    const VALUE_STATE_TYPE_ERROR = { key: "VALUE_STATE_TYPE_ERROR", defaultText: "Value State Error" };
    const VALUE_STATE_TYPE_WARNING = { key: "VALUE_STATE_TYPE_WARNING", defaultText: "Value State Warning" };
    const VALUE_STATE_TYPE_SUCCESS = { key: "VALUE_STATE_TYPE_SUCCESS", defaultText: "Value State Success" };
    const VALUE_STATE_TYPE_INFORMATION = { key: "VALUE_STATE_TYPE_INFORMATION", defaultText: "Value State Information" };
    const VALUE_STATE_ERROR = { key: "VALUE_STATE_ERROR", defaultText: "Invalid entry" };
    const VALUE_STATE_WARNING = { key: "VALUE_STATE_WARNING", defaultText: "Warning issued" };
    const VALUE_STATE_INFORMATION = { key: "VALUE_STATE_INFORMATION", defaultText: "Informative entry" };
    const VALUE_STATE_SUCCESS = { key: "VALUE_STATE_SUCCESS", defaultText: "Entry successfully validated" };
    const VALUE_STATE_LINK = { key: "VALUE_STATE_LINK", defaultText: "To move the focus to the link, press Ctrl+Alt+F8" };
    const VALUE_STATE_LINK_MAC = { key: "VALUE_STATE_LINK_MAC", defaultText: "To move the focus to the link, press Cmd+Option+F8" };
    const VALUE_STATE_LINKS = { key: "VALUE_STATE_LINKS", defaultText: "To go to the first link, press Ctrl+Alt+F8. To move to the next link, use Tab" };
    const VALUE_STATE_LINKS_MAC = { key: "VALUE_STATE_LINKS_MAC", defaultText: "To go to the first link, press Cmd+Option+F8. To move to the next link, use Tab" };
    const DIALOG_ARIA_DESCRIBEDBY_RESIZABLE = { key: "DIALOG_ARIA_DESCRIBEDBY_RESIZABLE", defaultText: "Use shift+arrow keys to resize" };
    const DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE = { key: "DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE", defaultText: "Use arrow keys to move" };
    const DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE_RESIZABLE = { key: "DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE_RESIZABLE", defaultText: "Use arrow keys to move, Shift+arrow keys to resize" };
    const DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE_RESIZABLE = { key: "DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE_RESIZABLE", defaultText: "Tab to the end of dialog to reach drag and resize handle." };
    const DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE = { key: "DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE", defaultText: "Tab to the end of dialog to reach drag handle." };
    const DIALOG_ARIA_DESCRIBEDBY_REACH_RESIZABLE = { key: "DIALOG_ARIA_DESCRIBEDBY_REACH_RESIZABLE", defaultText: "Tab to the end of dialog to reach resize handle." };
    const DIALOG_RESIZE_HANDLE_TOOLTIP = { key: "DIALOG_RESIZE_HANDLE_TOOLTIP", defaultText: "Drag handle to resize (shift+arrow)" };
    const DIALOG_DRAG_AND_RESIZE_HANDLE_ARIA_LABEL = { key: "DIALOG_DRAG_AND_RESIZE_HANDLE_ARIA_LABEL", defaultText: "Drag and Resize Dialog" };
    const DIALOG_DRAG_HANDLE_ARIA_LABEL = { key: "DIALOG_DRAG_HANDLE_ARIA_LABEL", defaultText: "Drag Dialog" };
    const DIALOG_RESIZE_HANDLE_ARIA_LABEL = { key: "DIALOG_RESIZE_HANDLE_ARIA_LABEL", defaultText: "Resize Dialog" };
    const DIALOG_HANDLE_ARIA_ROLEDESCRIPTION = { key: "DIALOG_HANDLE_ARIA_ROLEDESCRIPTION", defaultText: "Handle" };
    const DIALOG_HEADER_ARIA_LABEL = { key: "DIALOG_HEADER_ARIA_LABEL", defaultText: "Header" };
    const DIALOG_CONTENT_ARIA_LABEL = { key: "DIALOG_CONTENT_ARIA_LABEL", defaultText: "Content" };
    const DIALOG_FOOTER_ARIA_LABEL = { key: "DIALOG_FOOTER_ARIA_LABEL", defaultText: "Footer" };
    const DIALOG_FULLSCREEN_MAXIMIZE = { key: "DIALOG_FULLSCREEN_MAXIMIZE", defaultText: "Maximize (Shift+Ctrl+F)" };
    const DIALOG_FULLSCREEN_RESTORE = { key: "DIALOG_FULLSCREEN_RESTORE", defaultText: "Restore (Shift+Ctrl+F)" };
    const POPOVER_RESIZE_HANDLE_ARIA_LABEL = { key: "POPOVER_RESIZE_HANDLE_ARIA_LABEL", defaultText: "Resize popover" };
    const POPOVER_HANDLE_ARIA_ROLEDESCRIPTION = { key: "POPOVER_HANDLE_ARIA_ROLEDESCRIPTION", defaultText: "Handle" };
    const POPOVER_ARIA_DESCRIBEDBY_RESIZABLE = { key: "POPOVER_ARIA_DESCRIBEDBY_RESIZABLE", defaultText: "Use Shift+Arrow keys to resize" };
    const POPOVER_RESIZE_HANDLE_TOOLTIP = { key: "POPOVER_RESIZE_HANDLE_TOOLTIP", defaultText: "Drag handle to resize (Shift+Arrow)" };
    const LABEL_COLON = { key: "LABEL_COLON", defaultText: ":" };
    const FORM_CHECKABLE_REQUIRED = { key: "FORM_CHECKABLE_REQUIRED", defaultText: "Please tick this box if you want to proceed." };
    const FORM_SELECTABLE_REQUIRED2 = { key: "FORM_SELECTABLE_REQUIRED2", defaultText: "Please select one of these options." };
    const CHECKBOX_CHECKED = { key: "CHECKBOX_CHECKED", defaultText: "Checked" };
    const CHECKBOX_NOT_CHECKED = { key: "CHECKBOX_NOT_CHECKED", defaultText: "Not checked" };
    const CHECKBOX_ARIA_TYPE = { key: "CHECKBOX_ARIA_TYPE", defaultText: "Checkbox" };
    const ICON_ARIA_TYPE_IMAGE = { key: "ICON_ARIA_TYPE_IMAGE", defaultText: "Image" };
    const ICON_ARIA_TYPE_INTERACTIVE = { key: "ICON_ARIA_TYPE_INTERACTIVE", defaultText: "Button" };

    var defaultThemeBase = `:root {--sapThemeMetaData-Base-baseLib:{"Path": "Base.baseLib.sap_horizon.css_variables","PathPattern": "/%frameworkId%/%libId%/%themeId%/%fileId%.css","Extends": ["baseTheme"],"Tags": ["Fiori_3","LightColorScheme"],"FallbackThemeId": "sap_fiori_3","Engine":{"Name": "theming-engine","Version": "17.0.29"},"Version":{"Build": "11.36.4.20260616082028","Source": "11.36.4"}};--sapBrandColor: #0070f2;--sapHighlightColor: #0064d9;--sapBaseColor: #fff;--sapShellColor: #fff;--sapBackgroundColor: #f5f6f7;--sapFontFamily: "72", "72full", Arial, Helvetica, sans-serif;--sapFontSize: .875rem;--sapTextColor: #131e29;--sapLinkColor: #0064d9;--sapCompanyLogo: none;--sapFavicon: none;--sapBackgroundImage: none;--sapBackgroundImageOpacity: 1;--sapBackgroundImageRepeat: false;--sapSelectedColor: #0064d9;--sapHoverColor: #eaecee;--sapActiveColor: #dee2e5;--sapTitleColor: #131e29;--sapNegativeColor: #aa0808;--sapCriticalColor: #e76500;--sapPositiveColor: #256f3a;--sapInformativeColor: #0070f2;--sapNeutralColor: #788fa6;--sapNegativeElementColor: #f53232;--sapCriticalElementColor: #e76500;--sapPositiveElementColor: #30914c;--sapInformativeElementColor: #0070f2;--sapNeutralElementColor: #788fa6;--sapNegativeTextColor: #aa0808;--sapCriticalTextColor: #b44f00;--sapPositiveTextColor: #256f3a;--sapInformativeTextColor: #0064d9;--sapNeutralTextColor: #131e29;--sapErrorColor: #aa0808;--sapWarningColor: #e76500;--sapSuccessColor: #256f3a;--sapInformationColor: #0070f2;--sapErrorBackground: #ffeaf4;--sapWarningBackground: #fff8d6;--sapSuccessBackground: #f5fae5;--sapInformationBackground: #e1f4ff;--sapNeutralBackground: #eff1f2;--sapErrorBorderColor: #e90b0b;--sapWarningBorderColor: #dd6100;--sapSuccessBorderColor: #30914c;--sapInformationBorderColor: #0070f2;--sapNeutralBorderColor: #788fa6;--sapElement_LineHeight: 2.75rem;--sapElement_Height: 2.25rem;--sapElement_BorderWidth: .0625rem;--sapElement_BorderCornerRadius: .75rem;--sapElement_Compact_LineHeight: 2rem;--sapElement_Compact_Height: 1.625rem;--sapElement_Condensed_LineHeight: 1.5rem;--sapElement_Condensed_Height: 1.375rem;--sapContent_LineHeight: 1.5;--sapContent_IconHeight: 1rem;--sapContent_IconColor: #131e29;--sapContent_ContrastIconColor: #fff;--sapContent_NonInteractiveIconColor: #758ca4;--sapContent_MarkerIconColor: #5d36ff;--sapContent_MarkerTextColor: #046c7a;--sapContent_MeasureIndicatorColor: #556b81;--sapContent_Selected_MeasureIndicatorColor: #0064d9;--sapContent_Placeholderloading_Background: #ccc;--sapContent_Placeholderloading_Gradient: linear-gradient(to right, #ccc 0%, #ccc 20%, #999 50%, #ccc 80%, #ccc 100%);--sapContent_ImagePlaceholderBackground: #eaecee;--sapContent_ImagePlaceholderForegroundColor: #556b82;--sapContent_RatedColor: #d27700;--sapContent_UnratedColor: #758ca4;--sapContent_BusyColor: #0064d9;--sapContent_FocusColor: #0032a5;--sapContent_FocusStyle: solid;--sapContent_FocusWidth: .125rem;--sapContent_ContrastFocusColor: #fff;--sapContent_ShadowColor: #223548;--sapContent_ContrastShadowColor: #fff;--sapContent_Shadow0: 0 0 .125rem 0 rgba(34,53,72,.2), 0 .125rem .25rem 0 rgba(34,53,72,.2);--sapContent_Shadow1: 0 0 0 .0625rem rgba(34,53,72,.48), 0 .125rem .5rem 0 rgba(34,53,72,.3);--sapContent_Shadow2: 0 0 0 .0625rem rgba(34,53,72,.48), 0 .625rem 1.875rem 0 rgba(34,53,72,.25);--sapContent_Shadow3: 0 0 0 .0625rem rgba(34,53,72,.48), 0 1.25rem 5rem 0 rgba(34,53,72,.25);--sapContent_TextShadow: 0 0 .125rem #fff;--sapContent_ContrastTextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapContent_HeaderShadow: 0 .125rem .125rem 0 rgba(34,53,72,.05), inset 0 -.0625rem 0 0 #d9d9d9;--sapContent_Interaction_Shadow: inset 0 0 0 .0625rem rgba(85,107,129,.25);--sapContent_Selected_Shadow: inset 0 0 0 .0625rem rgba(79,160,255,.5);--sapContent_Negative_Shadow: inset 0 0 0 .0625rem rgba(255,142,196,.45);--sapContent_Critical_Shadow: inset 0 0 0 .0625rem rgba(255,213,10,.4);--sapContent_Positive_Shadow: inset 0 0 0 .0625rem rgba(48,145,76,.18);--sapContent_Informative_Shadow: inset 0 0 0 .0625rem rgba(104,174,255,.5);--sapContent_Neutral_Shadow: inset 0 0 0 .0625rem rgba(120,143,166,.3);--sapContent_SearchHighlightColor: #dafdf5;--sapContent_HelpColor: #188918;--sapContent_LabelColor: #556b82;--sapContent_MonospaceFontFamily: "72Mono", "72Monofull", lucida console, monospace;--sapContent_MonospaceBoldFontFamily: "72Mono-Bold", "72Mono-Boldfull", lucida console, monospace;--sapContent_IconFontFamily: "SAP-icons";--sapContent_DisabledTextColor: rgba(19,30,41,.6);--sapContent_DisabledOpacity: .4;--sapContent_ContrastTextThreshold: .65;--sapContent_ContrastTextColor: #fff;--sapContent_ForegroundColor: #efefef;--sapContent_ForegroundBorderColor: #758ca4;--sapContent_ForegroundTextColor: #131e29;--sapContent_BadgeBackground: #aa0808;--sapContent_BadgeTextColor: #fff;--sapContent_BadgeBorderColor: #fff;--sapContent_DragAndDropActiveColor: #0064d9;--sapContent_Selected_TextColor: #0064d9;--sapContent_Selected_Background: #fff;--sapContent_Selected_Hover_Background: #e3f0ff;--sapContent_Selected_ForegroundColor: #0064d9;--sapContent_ForcedColorAdjust: none;--sapContent_Lite_Shadow: none;--sapContent_Illustrative_Color1: #9b015d;--sapContent_Illustrative_Color2: #56bdff;--sapContent_Illustrative_Color3: #ff7f4c;--sapContent_Illustrative_Color4: #00144a;--sapContent_Illustrative_Color5: #a9b4be;--sapContent_Illustrative_Color6: #d5dadd;--sapContent_Illustrative_Color7: #dbf1ff;--sapContent_Illustrative_Color8: #fff;--sapContent_Illustrative_Color9: #0899a7;--sapContent_Illustrative_Color10: #dbf1ff;--sapContent_Illustrative_Color11: #df1278;--sapContent_Illustrative_Color12: #00a800;--sapContent_Illustrative_Color13: #0070f2;--sapContent_Illustrative_Color14: #0040b0;--sapContent_Illustrative_Color15: #c35500;--sapContent_Illustrative_Color16: #8d2a00;--sapContent_Illustrative_Color17: #046c7c;--sapContent_Illustrative_Color18: #bce5ff;--sapContent_Illustrative_Color19: #a3dbff;--sapContent_Illustrative_Color20: #89d1ff;--sapContent_Illustrative_Color21: #1b90ff;--sapContent_Illustrative_Color22: #00144a;--sapContent_Illustrative_Color23: #d20a0a;--sapContent_Illustrative_Color24: #ffb2d2;--sapContent_Illustrative_Color25: #ffeaf4;--sapContent_Illustrative_Color26: #ffdf72;--sapContent_Illustrative_Color27: #fff8d6;--sapContent_Illustrative_Color28: #a93e00;--sapContent_Illustrative_Color29: #450b00;--sapContent_Illustrative_Color30: #340800;--sapContent_Illustrative_Color31: #ffab92;--sapContent_Space_S: 1rem;--sapContent_Space_M: 2rem;--sapContent_Space_L: 2rem;--sapContent_Space_XL: 3rem;--sapContent_Space_Tiny: .5rem;--sapContent_Space_Small: 1rem;--sapContent_Space_Medium: 2rem;--sapContent_Space_Large: 3rem;--sapContent_Margin_Tiny: 0 0 1rem;--sapContent_Margin_Small: 1rem;--sapContent_Margin_Medium: 1rem 2rem;--sapContent_Margin_Large: 1rem 3rem;--sapContent_Margin_S: 0 0 1rem;--sapContent_Margin_M: 1rem;--sapContent_Margin_L: 1rem 2rem;--sapContent_Margin_XL: 1rem 3rem;--sapContent_Padding_S: 0rem;--sapContent_Padding_M: 2rem;--sapContent_Padding_L: 2rem;--sapContent_Padding_XL: 3rem;--sapContent_Gap: 1rem;--sapContent_Success_HeaderShadow: 0 .125rem .125rem 0 rgba(34,53,72,.05), inset 0 -.0625rem 0 0 #30914c;--sapContent_Warning_HeaderShadow: 0 .125rem .125rem 0 rgba(34,53,72,.05), inset 0 -.0625rem 0 0 #dd6100;--sapContent_Error_HeaderShadow: 0 .125rem .125rem 0 rgba(34,53,72,.05), inset 0 -.0625rem 0 0 #e90b0b;--sapContent_Information_HeaderShadow: 0 .125rem .125rem 0 rgba(34,53,72,.05), inset 0 -.0625rem 0 0 #0070f2;--sapFontLightFamily: "72-Light", "72-Lightfull", "72", "72full", Arial, Helvetica, sans-serif;--sapFontBoldFamily: "72-Bold", "72-Boldfull", "72", "72full", Arial, Helvetica, sans-serif;--sapFontSemiboldFamily: "72-Semibold", "72-Semiboldfull", "72", "72full", Arial, Helvetica, sans-serif;--sapFontSemiboldDuplexFamily: "72-SemiboldDuplex", "72-SemiboldDuplexfull", "72", "72full", Arial, Helvetica, sans-serif;--sapFontBlackFamily: "72Black", "72Blackfull","72", "72full", Arial, Helvetica, sans-serif;--sapFontHeaderFamily: "72-Bold", "72-Boldfull", "72", "72full", Arial, Helvetica, sans-serif;--sapFontSmallSize: .75rem;--sapFontLargeSize: 1rem;--sapFontHeader1Size: 3rem;--sapFontHeader2Size: 2rem;--sapFontHeader3Size: 1.5rem;--sapFontHeader4Size: 1.25rem;--sapFontHeader5Size: 1rem;--sapFontHeader6Size: .875rem;--sapLink_TextDecoration: none;--sapLink_Hover_Color: #0064d9;--sapLink_Hover_TextDecoration: underline;--sapLink_Active_Color: #0064d9;--sapLink_Active_TextDecoration: none;--sapLink_Visited_Color: #0064d9;--sapLink_InvertedColor: #a6cfff;--sapLink_SubtleColor: #131e29;--sapShell_Background: #eff1f2;--sapShell_BackgroundImage: linear-gradient(to bottom, #eff1f2, #eff1f2);--sapShell_BackgroundImageOpacity: 1;--sapShell_BackgroundImageRepeat: false;--sapShell_BorderColor: #d9d9d9;--sapShell_TextColor: #131e29;--sapShell_InteractiveBackground: #eff1f2;--sapShell_InteractiveTextColor: #131e29;--sapShell_InteractiveBorderColor: #556b81;--sapShell_GroupTitleTextColor: #131e29;--sapShell_GroupTitleTextShadow: 0 0 .125rem #fff;--sapShell_Hover_Background: #fff;--sapShell_Active_Background: #fff;--sapShell_Active_TextColor: #0070f2;--sapShell_Selected_Background: #fff;--sapShell_Selected_TextColor: #0070f2;--sapShell_Selected_Hover_Background: #fff;--sapShell_Favicon: none;--sapShell_Navigation_Background: #fff;--sapShell_Navigation_Hover_Background: #fff;--sapShell_Navigation_SelectedColor: #0064d9;--sapShell_Navigation_Selected_TextColor: #0064d9;--sapShell_Navigation_TextColor: #131e29;--sapShell_Navigation_Active_TextColor: #0064d9;--sapShell_Navigation_Active_Background: #fff;--sapShell_Shadow: 0 .125rem .125rem 0 rgba(34,53,72,.15), inset 0 -.0625rem 0 0 rgba(34,53,72,.2);--sapShell_NegativeColor: #aa0808;--sapShell_CriticalColor: #b44f00;--sapShell_PositiveColor: #256f3a;--sapShell_InformativeColor: #0064d9;--sapShell_NeutralColor: #131e29;--sapShell_Assistant_ForegroundColor: #5d36ff;--sapShell_SubBrand_TextColor: #003e87;--sapShell_HeroBanner_Background: #0070f2;--sapShell_HeroBanner_BackgroundImage: linear-gradient(135deg, transparent 45%, rgba(0,0,0,.45) 75%);--sapShell_HeroBanner_TextColor: #fff;--sapShell_Category_1_Background: #0057d2;--sapShell_Category_1_BorderColor: #0057d2;--sapShell_Category_1_TextColor: #fff;--sapShell_Category_1_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_2_Background: #df1278;--sapShell_Category_2_BorderColor: #df1278;--sapShell_Category_2_TextColor: #fff;--sapShell_Category_2_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_3_Background: #e76500;--sapShell_Category_3_BorderColor: #e76500;--sapShell_Category_3_TextColor: #fff;--sapShell_Category_3_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_4_Background: #7800a4;--sapShell_Category_4_BorderColor: #7800a4;--sapShell_Category_4_TextColor: #fff;--sapShell_Category_4_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_5_Background: #aa2608;--sapShell_Category_5_BorderColor: #aa2608;--sapShell_Category_5_TextColor: #fff;--sapShell_Category_5_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_6_Background: #07838f;--sapShell_Category_6_BorderColor: #07838f;--sapShell_Category_6_TextColor: #fff;--sapShell_Category_6_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_7_Background: #f31ded;--sapShell_Category_7_BorderColor: #f31ded;--sapShell_Category_7_TextColor: #fff;--sapShell_Category_7_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_8_Background: #188918;--sapShell_Category_8_BorderColor: #188918;--sapShell_Category_8_TextColor: #fff;--sapShell_Category_8_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_9_Background: #002a86;--sapShell_Category_9_BorderColor: #002a86;--sapShell_Category_9_TextColor: #fff;--sapShell_Category_9_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_10_Background: #5b738b;--sapShell_Category_10_BorderColor: #5b738b;--sapShell_Category_10_TextColor: #fff;--sapShell_Category_10_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_11_Background: #d20a0a;--sapShell_Category_11_BorderColor: #d20a0a;--sapShell_Category_11_TextColor: #fff;--sapShell_Category_11_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_12_Background: #7858ff;--sapShell_Category_12_BorderColor: #7858ff;--sapShell_Category_12_TextColor: #fff;--sapShell_Category_12_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_13_Background: #a00875;--sapShell_Category_13_BorderColor: #a00875;--sapShell_Category_13_TextColor: #fff;--sapShell_Category_13_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_14_Background: #14565b;--sapShell_Category_14_BorderColor: #14565b;--sapShell_Category_14_TextColor: #fff;--sapShell_Category_14_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_15_Background: #223548;--sapShell_Category_15_BorderColor: #223548;--sapShell_Category_15_TextColor: #fff;--sapShell_Category_15_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Category_16_Background: #1e592f;--sapShell_Category_16_BorderColor: #1e592f;--sapShell_Category_16_TextColor: #fff;--sapShell_Category_16_TextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapShell_Space_S: .5rem;--sapShell_Space_M: 2rem;--sapShell_Space_L: 2rem;--sapShell_Space_XL: 3rem;--sapShell_Gap_S: .5rem;--sapShell_Gap_M: 1rem;--sapShell_Gap_L: 1rem;--sapShell_Gap_XL: 1rem;--sapShell_GroupGap_S: 2rem;--sapShell_GroupGap_M: 3rem;--sapShell_GroupGap_L: 3rem;--sapShell_GroupGap_XL: 3rem;--sapAssistant_Color1: #5d36ff;--sapAssistant_Color2: #a100c2;--sapAssistant_BackgroundGradient: linear-gradient(#5d36ff, #a100c2);--sapAssistant_Background: #5d36ff;--sapAssistant_BorderColor: #5d36ff;--sapAssistant_TextColor: #fff;--sapAssistant_Hover_Background: #2800cf;--sapAssistant_Hover_BorderColor: #2800cf;--sapAssistant_Hover_TextColor: #fff;--sapAssistant_Active_Background: #fff;--sapAssistant_Active_BorderColor: #5d36ff;--sapAssistant_Active_TextColor: #5d36ff;--sapAssistant_Question_Background: #eae5ff;--sapAssistant_Question_BorderColor: #eae5ff;--sapAssistant_Question_TextColor: #131e29;--sapAssistant_Answer_Background: #eff1f2;--sapAssistant_Answer_BorderColor: #eff1f2;--sapAssistant_Answer_TextColor: #131e29;--sapAvatar_1_Background: #fff3b8;--sapAvatar_1_BorderColor: #fff3b8;--sapAvatar_1_TextColor: #a45d00;--sapAvatar_1_Hover_Background: #fff3b8;--sapAvatar_2_Background: #ffd0e7;--sapAvatar_2_BorderColor: #ffd0e7;--sapAvatar_2_TextColor: #aa0808;--sapAvatar_2_Hover_Background: #ffd0e7;--sapAvatar_3_Background: #ffdbe7;--sapAvatar_3_BorderColor: #ffdbe7;--sapAvatar_3_TextColor: #ba066c;--sapAvatar_3_Hover_Background: #ffdbe7;--sapAvatar_4_Background: #ffdcf3;--sapAvatar_4_BorderColor: #ffdcf3;--sapAvatar_4_TextColor: #a100c2;--sapAvatar_4_Hover_Background: #ffdcf3;--sapAvatar_5_Background: #ded3ff;--sapAvatar_5_BorderColor: #ded3ff;--sapAvatar_5_TextColor: #552cff;--sapAvatar_5_Hover_Background: #ded3ff;--sapAvatar_6_Background: #d1efff;--sapAvatar_6_BorderColor: #d1efff;--sapAvatar_6_TextColor: #0057d2;--sapAvatar_6_Hover_Background: #d1efff;--sapAvatar_7_Background: #c2fcee;--sapAvatar_7_BorderColor: #c2fcee;--sapAvatar_7_TextColor: #046c7a;--sapAvatar_7_Hover_Background: #c2fcee;--sapAvatar_8_Background: #ebf5cb;--sapAvatar_8_BorderColor: #ebf5cb;--sapAvatar_8_TextColor: #256f3a;--sapAvatar_8_Hover_Background: #ebf5cb;--sapAvatar_9_Background: #ddccf0;--sapAvatar_9_BorderColor: #ddccf0;--sapAvatar_9_TextColor: #6c32a9;--sapAvatar_9_Hover_Background: #ddccf0;--sapAvatar_10_Background: #eaecee;--sapAvatar_10_BorderColor: #eaecee;--sapAvatar_10_TextColor: #556b82;--sapAvatar_10_Hover_Background: #eaecee;--sapAvatar_Lite_BorderColor: transparent;--sapAvatar_Lite_Background: transparent;--sapAvatar_Hover_BorderColor: rgba(85,107,129,.25);--sapButton_Background: #fff;--sapButton_BorderColor: #bcc3ca;--sapButton_BorderWidth: .0625rem;--sapButton_BorderCornerRadius: .5rem;--sapButton_TextColor: #0064d9;--sapButton_FontFamily: "72-SemiboldDuplex", "72-SemiboldDuplexfull", "72", "72full", Arial, Helvetica, sans-serif;--sapButton_Hover_Background: #eaecee;--sapButton_Hover_BorderColor: #bcc3ca;--sapButton_Hover_TextColor: #0064d9;--sapButton_IconColor: #0064d9;--sapButton_Active_Background: #fff;--sapButton_Active_BorderColor: #0064d9;--sapButton_Active_TextColor: #0064d9;--sapButton_Emphasized_Background: #0070f2;--sapButton_Emphasized_BorderColor: #0070f2;--sapButton_Emphasized_BorderWidth: .0625rem;--sapButton_Emphasized_TextColor: #fff;--sapButton_Emphasized_FontFamily: "72-Bold", "72-Boldfull", "72", "72full", Arial, Helvetica, sans-serif;--sapButton_Emphasized_Hover_Background: #0064d9;--sapButton_Emphasized_Hover_BorderColor: #0064d9;--sapButton_Emphasized_Hover_TextColor: #fff;--sapButton_Emphasized_Active_Background: #fff;--sapButton_Emphasized_Active_BorderColor: #0064d9;--sapButton_Emphasized_Active_TextColor: #0064d9;--sapButton_Emphasized_TextShadow: transparent;--sapButton_Reject_Background: #ffd6e9;--sapButton_Reject_BorderColor: #ffc2de;--sapButton_Reject_TextColor: #aa0808;--sapButton_Reject_Hover_Background: #ffbddb;--sapButton_Reject_Hover_BorderColor: #ffbddb;--sapButton_Reject_Hover_TextColor: #aa0808;--sapButton_Reject_Active_Background: #fff;--sapButton_Reject_Active_BorderColor: #e90b0b;--sapButton_Reject_Active_TextColor: #aa0808;--sapButton_Reject_Selected_Background: #fff;--sapButton_Reject_Selected_BorderColor: #e90b0b;--sapButton_Reject_Selected_TextColor: #aa0808;--sapButton_Reject_Selected_Hover_Background: #ffbddb;--sapButton_Reject_Selected_Hover_BorderColor: #e90b0b;--sapButton_Accept_Background: #ebf5cb;--sapButton_Accept_BorderColor: #dbeda0;--sapButton_Accept_TextColor: #256f3a;--sapButton_Accept_Hover_Background: #e3f1b6;--sapButton_Accept_Hover_BorderColor: #e3f1b6;--sapButton_Accept_Hover_TextColor: #256f3a;--sapButton_Accept_Active_Background: #fff;--sapButton_Accept_Active_BorderColor: #30914c;--sapButton_Accept_Active_TextColor: #256f3a;--sapButton_Accept_Selected_Background: #fff;--sapButton_Accept_Selected_BorderColor: #30914c;--sapButton_Accept_Selected_TextColor: #256f3a;--sapButton_Accept_Selected_Hover_Background: #e3f1b6;--sapButton_Accept_Selected_Hover_BorderColor: #30914c;--sapButton_Lite_Background: transparent;--sapButton_Lite_BorderColor: transparent;--sapButton_Lite_TextColor: #0064d9;--sapButton_Lite_Hover_Background: #eaecee;--sapButton_Lite_Hover_BorderColor: #bcc3ca;--sapButton_Lite_Hover_TextColor: #0064d9;--sapButton_Lite_Active_Background: #fff;--sapButton_Lite_Active_BorderColor: #0064d9;--sapButton_Selected_Background: #edf6ff;--sapButton_Selected_BorderColor: #0064d9;--sapButton_Selected_TextColor: #0064d9;--sapButton_Selected_Hover_Background: #d9ecff;--sapButton_Selected_Hover_BorderColor: #0064d9;--sapButton_Attention_Background: #fff3b7;--sapButton_Attention_BorderColor: #ffeb84;--sapButton_Attention_TextColor: #b44f00;--sapButton_Attention_Hover_Background: #ffef9e;--sapButton_Attention_Hover_BorderColor: #ffef9e;--sapButton_Attention_Hover_TextColor: #b44f00;--sapButton_Attention_Active_Background: #fff;--sapButton_Attention_Active_BorderColor: #dd6100;--sapButton_Attention_Active_TextColor: #b44f00;--sapButton_Attention_Selected_Background: #fff;--sapButton_Attention_Selected_BorderColor: #dd6100;--sapButton_Attention_Selected_TextColor: #b44f00;--sapButton_Attention_Selected_Hover_Background: #ffef9e;--sapButton_Attention_Selected_Hover_BorderColor: #dd6100;--sapButton_Negative_Background: #f53232;--sapButton_Negative_BorderColor: #f53232;--sapButton_Negative_TextColor: #fff;--sapButton_Negative_Hover_Background: #e90b0b;--sapButton_Negative_Hover_BorderColor: #e90b0b;--sapButton_Negative_Hover_TextColor: #fff;--sapButton_Negative_Active_Background: #fff;--sapButton_Negative_Active_BorderColor: #f53232;--sapButton_Negative_Active_TextColor: #aa0808;--sapButton_Critical_Background: #e76500;--sapButton_Critical_BorderColor: #e76500;--sapButton_Critical_TextColor: #fff;--sapButton_Critical_Hover_Background: #dd6100;--sapButton_Critical_Hover_BorderColor: #dd6100;--sapButton_Critical_Hover_TextColor: #fff;--sapButton_Critical_Active_Background: #fff;--sapButton_Critical_Active_BorderColor: #dd6100;--sapButton_Critical_Active_TextColor: #b44f00;--sapButton_Success_Background: #30914c;--sapButton_Success_BorderColor: #30914c;--sapButton_Success_TextColor: #fff;--sapButton_Success_Hover_Background: #2c8646;--sapButton_Success_Hover_BorderColor: #2c8646;--sapButton_Success_Hover_TextColor: #fff;--sapButton_Success_Active_Background: #fff;--sapButton_Success_Active_BorderColor: #30914c;--sapButton_Success_Active_TextColor: #256f3a;--sapButton_Information_Background: #e8f3ff;--sapButton_Information_BorderColor: #b5d8ff;--sapButton_Information_TextColor: #0064d9;--sapButton_Information_Hover_Background: #d4e8ff;--sapButton_Information_Hover_BorderColor: #b5d8ff;--sapButton_Information_Hover_TextColor: #0064d9;--sapButton_Information_Active_Background: #fff;--sapButton_Information_Active_BorderColor: #0064d9;--sapButton_Information_Active_TextColor: #0064d9;--sapButton_Neutral_Background: #e8f3ff;--sapButton_Neutral_BorderColor: #b5d8ff;--sapButton_Neutral_TextColor: #0064d9;--sapButton_Neutral_Hover_Background: #d4e8ff;--sapButton_Neutral_Hover_BorderColor: #b5d8ff;--sapButton_Neutral_Hover_TextColor: #0064d9;--sapButton_Neutral_Active_Background: #fff;--sapButton_Neutral_Active_BorderColor: #0064d9;--sapButton_Neutral_Active_TextColor: #0064d9;--sapButton_Track_Background: #788fa6;--sapButton_Track_BorderColor: #788fa6;--sapButton_Track_TextColor: #fff;--sapButton_Track_Hover_Background: #637d97;--sapButton_Track_Hover_BorderColor: #637d97;--sapButton_Track_Selected_Background: #0064d9;--sapButton_Track_Selected_BorderColor: #0064d9;--sapButton_Track_Selected_TextColor: #fff;--sapButton_Track_Selected_Hover_Background: #0058c0;--sapButton_Track_Selected_Hover_BorderColor: #0058c0;--sapButton_Handle_Background: #fff;--sapButton_Handle_BorderColor: #fff;--sapButton_Handle_TextColor: #131e29;--sapButton_Handle_Hover_Background: #fff;--sapButton_Handle_Hover_BorderColor: rgba(255,255,255,.5);--sapButton_Handle_Selected_Background: #edf6ff;--sapButton_Handle_Selected_BorderColor: #edf6ff;--sapButton_Handle_Selected_TextColor: #0064d9;--sapButton_Handle_Selected_Hover_Background: #edf6ff;--sapButton_Handle_Selected_Hover_BorderColor: rgba(237,246,255,.5);--sapButton_Track_Negative_Background: #f53232;--sapButton_Track_Negative_BorderColor: #f53232;--sapButton_Track_Negative_TextColor: #fff;--sapButton_Track_Negative_Hover_Background: #e90b0b;--sapButton_Track_Negative_Hover_BorderColor: #e90b0b;--sapButton_Handle_Negative_Background: #fff;--sapButton_Handle_Negative_BorderColor: #fff;--sapButton_Handle_Negative_TextColor: #aa0808;--sapButton_Handle_Negative_Hover_Background: #fff;--sapButton_Handle_Negative_Hover_BorderColor: rgba(255,255,255,.5);--sapButton_Track_Positive_Background: #30914c;--sapButton_Track_Positive_BorderColor: #30914c;--sapButton_Track_Positive_TextColor: #fff;--sapButton_Track_Positive_Hover_Background: #2c8646;--sapButton_Track_Positive_Hover_BorderColor: #2c8646;--sapButton_Handle_Positive_Background: #fff;--sapButton_Handle_Positive_BorderColor: #fff;--sapButton_Handle_Positive_TextColor: #256f3a;--sapButton_Handle_Positive_Hover_Background: #fff;--sapButton_Handle_Positive_Hover_BorderColor: rgba(255,255,255,.5);--sapButton_TokenBackground: #fff;--sapButton_TokenBorderColor: #bcc3ca;--sapButton_TokenBorderCornerRadius: .375rem;--sapButton_Selected_TokenBorderWidth: .0625rem;--sapButton_ReadOnly_TokenBackground: #fff;--sapButton_Segment_BorderCornerRadius: .5rem;--sapField_Background: #fff;--sapField_BackgroundStyle: 0 100% / 100% .0625rem no-repeat linear-gradient(0deg, #556b81, #556b81) border-box;--sapField_TextColor: #131e29;--sapField_PlaceholderTextColor: #556b82;--sapField_BorderColor: #556b81;--sapField_HelpBackground: #fff;--sapField_BorderWidth: .0625rem;--sapField_BorderStyle: none;--sapField_BorderCornerRadius: .25rem;--sapField_Shadow: inset 0 0 0 .0625rem rgba(85,107,129,.25);--sapField_Hover_Background: #fff;--sapField_Hover_BackgroundStyle: 0 100% / 100% .0625rem no-repeat linear-gradient(0deg, #0064d9, #0064d9) border-box;--sapField_Hover_BorderColor: #0064d9;--sapField_Hover_HelpBackground: #fff;--sapField_Hover_Shadow: inset 0 0 0 .0625rem rgba(79,160,255,.5);--sapField_Hover_InvalidShadow: inset 0 0 0 .0625rem rgba(255,142,196,.45);--sapField_Hover_WarningShadow: inset 0 0 0 .0625rem rgba(255,213,10,.4);--sapField_Hover_SuccessShadow: inset 0 0 0 .0625rem rgba(48,145,76,.18);--sapField_Hover_InformationShadow: inset 0 0 0 .0625rem rgba(104,174,255,.5);--sapField_Active_BorderColor: #0064d9;--sapField_Focus_Background: #fff;--sapField_Focus_BorderColor: #0032a5;--sapField_Focus_HelpBackground: #fff;--sapField_ReadOnly_Background: #eaecee;--sapField_ReadOnly_BackgroundStyle: 0 100% / .375rem .0625rem repeat-x linear-gradient(90deg, #556b81 0, #556b81 .25rem, transparent .25rem) border-box;--sapField_ReadOnly_BorderColor: #556b81;--sapField_ReadOnly_BorderStyle: none;--sapField_ReadOnly_HelpBackground: #eaecee;--sapField_RequiredColor: #ba066c;--sapField_InvalidColor: #e90b0b;--sapField_InvalidBackground: #ffeaf4;--sapField_InvalidBackgroundStyle: 0 100% / 100% .125rem no-repeat linear-gradient(0deg, #e90b0b, #e90b0b) border-box;--sapField_InvalidBorderWidth: .125rem;--sapField_InvalidBorderStyle: none;--sapField_InvalidShadow: inset 0 0 0 .0625rem rgba(255,142,196,.45);--sapField_WarningColor: #dd6100;--sapField_WarningBackground: #fff8d6;--sapField_WarningBackgroundStyle: 0 100% / 100% .125rem no-repeat linear-gradient(0deg, #dd6100, #dd6100) border-box;--sapField_WarningBorderWidth: .125rem;--sapField_WarningBorderStyle: none;--sapField_WarningShadow: inset 0 0 0 .0625rem rgba(255,213,10,.4);--sapField_SuccessColor: #30914c;--sapField_SuccessBackground: #f5fae5;--sapField_SuccessBackgroundStyle: 0 100% / 100% .0625rem no-repeat linear-gradient(0deg, #30914c, #30914c) border-box;--sapField_SuccessBorderWidth: .0625rem;--sapField_SuccessBorderStyle: none;--sapField_SuccessShadow: inset 0 0 0 .0625rem rgba(48,145,76,.18);--sapField_InformationColor: #0070f2;--sapField_InformationBackground: #e1f4ff;--sapField_InformationBackgroundStyle: 0 100% / 100% .125rem no-repeat linear-gradient(0deg, #0070f2, #0070f2) border-box;--sapField_InformationBorderWidth: .125rem;--sapField_InformationBorderStyle: none;--sapField_InformationShadow: inset 0 0 0 .0625rem rgba(104,174,255,.5);--sapField_Selector_Hover_Background: #e3f0ff;--sapField_Selector_Hover_InvalidBackground: #fff;--sapField_Selector_Hover_WarningBackground: #fff;--sapField_Selector_Hover_SuccessBackground: #fff;--sapField_Selector_Hover_InformationBackground: #fff;--sapField_Picker_BorderColor: #556b81;--sapField_Picker_BorderWidth: .0625rem;--sapField_Selector_BorderStyle: solid;--sapField_Selector_ReadOnly_BorderStyle: dashed;--sapField_Selector_InvalidBorderStyle: solid;--sapField_Selector_WarningBorderStyle: solid;--sapField_Selector_SuccessBorderStyle: solid;--sapField_Selector_InformationBorderStyle: solid;--sapGroup_TitleBorderWidth: .0625rem;--sapGroup_TitleBackground: #fff;--sapGroup_TitleBorderColor: #a8b2bd;--sapGroup_TitleTextColor: #131e29;--sapGroup_Title_FontSize: 1rem;--sapGroup_ContentBackground: #fff;--sapGroup_ContentAlternatingBackground: #eaecee;--sapGroup_ContentBorderColor: #d9d9d9;--sapGroup_BorderWidth: .0625rem;--sapGroup_BorderCornerRadius: .75rem;--sapGroup_FooterBackground: transparent;--sapToolbar_Background: #fff;--sapToolbar_SeparatorColor: #d9d9d9;--sapList_HeaderBackground: #fff;--sapList_HeaderBorderColor: #a8b2bd;--sapList_HeaderTextColor: #131e29;--sapList_BorderColor: #e5e5e5;--sapList_BorderWidth: .0625rem;--sapList_TextColor: #131e29;--sapList_Active_TextColor: #131e29;--sapList_Active_Background: #dee2e5;--sapList_SelectionBackgroundColor: #ebf8ff;--sapList_SelectionBorderColor: #0064d9;--sapList_Hover_SelectionBackground: #dcf3ff;--sapList_Background: #fff;--sapList_Hover_Background: #eaecee;--sapList_AlternatingBackground: #f5f6f7;--sapList_GroupHeaderBackground: #fff;--sapList_GroupHeaderBorderColor: #a8b2bd;--sapList_GroupHeaderTextColor: #131e29;--sapList_TableGroupHeaderBackground: #eff1f2;--sapList_TableGroupHeaderBorderColor: #a8b2bd;--sapList_TableGroupHeaderTextColor: #131e29;--sapList_FooterBackground: #fff;--sapList_FooterTextColor: #131e29;--sapList_TableFooterBorder: #a8b2bd;--sapList_TableFixedBorderColor: #8c8c8c;--sapList_TableFixedColumnBorderWidth: .0625rem;--sapList_TableFixedRowBorderWidth: .125rem;--sapMessage_BorderWidth: .0625rem;--sapMessage_ErrorBorderColor: #ff8ec4;--sapMessage_WarningBorderColor: #ffe770;--sapMessage_SuccessBorderColor: #cee67e;--sapMessage_InformationBorderColor: #7bcfff;--sapMessage_Button_Hover_Background: rgba(234,236,238,.2);--sapPopover_BorderCornerRadius: .5rem;--sapProgress_Background: #d5dadd;--sapProgress_BorderColor: #d5dadd;--sapProgress_TextColor: #131e29;--sapProgress_FontSize: .875rem;--sapProgress_NegativeBackground: #ffdbec;--sapProgress_NegativeBorderColor: #ffdbec;--sapProgress_NegativeTextColor: #131e29;--sapProgress_CriticalBackground: #fff4bd;--sapProgress_CriticalBorderColor: #fff4bd;--sapProgress_CriticalTextColor: #131e29;--sapProgress_PositiveBackground: #e5f2ba;--sapProgress_PositiveBorderColor: #e5f2ba;--sapProgress_PositiveTextColor: #131e29;--sapProgress_InformationBackground: #cdedff;--sapProgress_InformationBorderColor: #cdedff;--sapProgress_InformationTextColor: #131e29;--sapProgress_Value_Background: #617b94;--sapProgress_Value_BorderColor: #617b94;--sapProgress_Value_TextColor: #788fa6;--sapProgress_Value_NegativeBackground: #f53232;--sapProgress_Value_NegativeBorderColor: #f53232;--sapProgress_Value_NegativeTextColor: #f53232;--sapProgress_Value_CriticalBackground: #e76500;--sapProgress_Value_CriticalBorderColor: #e76500;--sapProgress_Value_CriticalTextColor: #e76500;--sapProgress_Value_PositiveBackground: #30914c;--sapProgress_Value_PositiveBorderColor: #30914c;--sapProgress_Value_PositiveTextColor: #30914c;--sapProgress_Value_InformationBackground: #0070f2;--sapProgress_Value_InformationBorderColor: #0070f2;--sapProgress_Value_InformationTextColor: #0070f2;--sapScrollBar_FaceColor: #7b91a8;--sapScrollBar_TrackColor: #fff;--sapScrollBar_BorderColor: #7b91a8;--sapScrollBar_SymbolColor: #0064d9;--sapScrollBar_Dimension: .75rem;--sapScrollBar_Hover_FaceColor: #5b728b;--sapSlider_Background: #d5dadd;--sapSlider_BorderColor: #d5dadd;--sapSlider_Selected_Background: #0064d9;--sapSlider_Selected_BorderColor: #0064d9;--sapSlider_Selected_Dimension: .125rem;--sapSlider_HandleBackground: #fff;--sapSlider_HandleBorderColor: #b0d5ff;--sapSlider_RangeHandleBackground: #fff;--sapSlider_Hover_HandleBackground: #d9ecff;--sapSlider_Hover_HandleBorderColor: #b0d5ff;--sapSlider_Hover_RangeHandleBackground: #d9ecff;--sapSlider_Active_HandleBackground: #fff;--sapSlider_Active_HandleBorderColor: #0064d9;--sapSlider_Active_RangeHandleBackground: transparent;--sapPageHeader_Background: #fff;--sapPageHeader_BorderColor: #d9d9d9;--sapPageHeader_TextColor: #131e29;--sapPageFooter_Background: #fff;--sapPageFooter_BorderColor: #d9d9d9;--sapPageFooter_TextColor: #131e29;--sapInfobar_Background: #c2fcee;--sapInfobar_Hover_Background: #fff;--sapInfobar_Active_Background: #fff;--sapInfobar_NonInteractive_Background: #f5f6f7;--sapInfobar_TextColor: #046c7a;--sapObjectHeader_Background: #fff;--sapObjectHeader_Hover_Background: #eaecee;--sapObjectHeader_BorderColor: #d9d9d9;--sapObjectHeader_Title_TextColor: #131e29;--sapObjectHeader_Title_FontSize: 1.5rem;--sapObjectHeader_Title_SnappedFontSize: 1.25rem;--sapObjectHeader_Title_FontFamily: "72Black", "72Blackfull","72", "72full", Arial, Helvetica, sans-serif;--sapObjectHeader_Subtitle_TextColor: #556b82;--sapBlockLayer_Background: #000;--sapBlockLayer_Opacity: .2;--sapTab_TextColor: #131e29;--sapTab_ForegroundColor: #0064d9;--sapTab_IconColor: #0064d9;--sapTab_Background: #fff;--sapTab_Selected_TextColor: #0064d9;--sapTab_Selected_IconColor: #fff;--sapTab_Selected_Background: #0064d9;--sapTab_Selected_Indicator_Dimension: .1875rem;--sapTab_Positive_TextColor: #256f3a;--sapTab_Positive_ForegroundColor: #30914c;--sapTab_Positive_IconColor: #30914c;--sapTab_Positive_Selected_TextColor: #256f3a;--sapTab_Positive_Selected_IconColor: #fff;--sapTab_Positive_Selected_Background: #30914c;--sapTab_Negative_TextColor: #aa0808;--sapTab_Negative_ForegroundColor: #f53232;--sapTab_Negative_IconColor: #f53232;--sapTab_Negative_Selected_TextColor: #aa0808;--sapTab_Negative_Selected_IconColor: #fff;--sapTab_Negative_Selected_Background: #f53232;--sapTab_Critical_TextColor: #b44f00;--sapTab_Critical_ForegroundColor: #e76500;--sapTab_Critical_IconColor: #e76500;--sapTab_Critical_Selected_TextColor: #b44f00;--sapTab_Critical_Selected_IconColor: #fff;--sapTab_Critical_Selected_Background: #e76500;--sapTab_Neutral_TextColor: #131e29;--sapTab_Neutral_ForegroundColor: #788fa6;--sapTab_Neutral_IconColor: #788fa6;--sapTab_Neutral_Selected_TextColor: #131e29;--sapTab_Neutral_Selected_IconColor: #fff;--sapTab_Neutral_Selected_Background: #788fa6;--sapTile_Background: #fff;--sapTile_Hover_Background: #eaecee;--sapTile_Active_Background: #dee2e5;--sapTile_BorderColor: transparent;--sapTile_BorderCornerRadius: 1rem;--sapTile_TitleTextColor: #131e29;--sapTile_TextColor: #556b82;--sapTile_IconColor: #556b82;--sapTile_SeparatorColor: transparent;--sapTile_Interactive_BorderColor: #b3b3b3;--sapTile_OverlayBackground: #fff;--sapTile_OverlayForegroundColor: #131e29;--sapTile_Hover_ContentBackground: #fff;--sapTile_Active_ContentBackground: #fff;--sapAccentColor1: #d27700;--sapAccentColor2: #aa0808;--sapAccentColor3: #ba066c;--sapAccentColor4: #a100c2;--sapAccentColor5: #5d36ff;--sapAccentColor6: #0057d2;--sapAccentColor7: #046c7a;--sapAccentColor8: #256f3a;--sapAccentColor9: #6c32a9;--sapAccentColor10: #5b738b;--sapAccentBackgroundColor1: #fff3b8;--sapAccentBackgroundColor2: #ffd0e7;--sapAccentBackgroundColor3: #ffdbe7;--sapAccentBackgroundColor4: #ffdcf3;--sapAccentBackgroundColor5: #ded3ff;--sapAccentBackgroundColor6: #d1efff;--sapAccentBackgroundColor7: #c2fcee;--sapAccentBackgroundColor8: #ebf5cb;--sapAccentBackgroundColor9: #ddccf0;--sapAccentBackgroundColor10: #eaecee;--sapIndicationColor_1: #840606;--sapIndicationColor_1_Background: #840606;--sapIndicationColor_1_BorderColor: #840606;--sapIndicationColor_1_TextColor: #fff;--sapIndicationColor_1_Hover_Background: #6c0505;--sapIndicationColor_1_Active_Background: #fff;--sapIndicationColor_1_Active_BorderColor: #fb9d9d;--sapIndicationColor_1_Active_TextColor: #840606;--sapIndicationColor_1_Selected_Background: #fff;--sapIndicationColor_1_Selected_BorderColor: #fb9d9d;--sapIndicationColor_1_Selected_TextColor: #840606;--sapIndicationColor_1b: #fb9d9d;--sapIndicationColor_1b_TextColor: #830707;--sapIndicationColor_1b_Background: #fb9d9d;--sapIndicationColor_1b_BorderColor: #fb9d9d;--sapIndicationColor_1b_Hover_Background: #fa8585;--sapIndicationColor_2: #aa0808;--sapIndicationColor_2_Background: #aa0808;--sapIndicationColor_2_BorderColor: #aa0808;--sapIndicationColor_2_TextColor: #fff;--sapIndicationColor_2_Hover_Background: #920707;--sapIndicationColor_2_Active_Background: #fff;--sapIndicationColor_2_Active_BorderColor: #fcc4c4;--sapIndicationColor_2_Active_TextColor: #aa0808;--sapIndicationColor_2_Selected_Background: #fff;--sapIndicationColor_2_Selected_BorderColor: #fcc4c4;--sapIndicationColor_2_Selected_TextColor: #aa0808;--sapIndicationColor_2b: #fcc4c4;--sapIndicationColor_2b_TextColor: #a90909;--sapIndicationColor_2b_Background: #fcc4c4;--sapIndicationColor_2b_BorderColor: #fcc4c4;--sapIndicationColor_2b_Hover_Background: #fbacac;--sapIndicationColor_3: #b95100;--sapIndicationColor_3_Background: #e76500;--sapIndicationColor_3_BorderColor: #e76500;--sapIndicationColor_3_TextColor: #fff;--sapIndicationColor_3_Hover_Background: #d85e00;--sapIndicationColor_3_Active_Background: #fff;--sapIndicationColor_3_Active_BorderColor: #ffdfc3;--sapIndicationColor_3_Active_TextColor: #b95100;--sapIndicationColor_3_Selected_Background: #fff;--sapIndicationColor_3_Selected_BorderColor: #ffdfc3;--sapIndicationColor_3_Selected_TextColor: #b95100;--sapIndicationColor_3b: #ffdfc3;--sapIndicationColor_3b_TextColor: #a44d00;--sapIndicationColor_3b_Background: #ffdfc3;--sapIndicationColor_3b_BorderColor: #ffdfc3;--sapIndicationColor_3b_Hover_Background: #ffd1a9;--sapIndicationColor_4: #256f3a;--sapIndicationColor_4_Background: #256f3a;--sapIndicationColor_4_BorderColor: #256f3a;--sapIndicationColor_4_TextColor: #fff;--sapIndicationColor_4_Hover_Background: #1f5c30;--sapIndicationColor_4_Active_Background: #fff;--sapIndicationColor_4_Active_BorderColor: #bae8bc;--sapIndicationColor_4_Active_TextColor: #256f3a;--sapIndicationColor_4_Selected_Background: #fff;--sapIndicationColor_4_Selected_BorderColor: #bae8bc;--sapIndicationColor_4_Selected_TextColor: #256f3a;--sapIndicationColor_4b: #bae8bc;--sapIndicationColor_4b_TextColor: #256f28;--sapIndicationColor_4b_Background: #bae8bc;--sapIndicationColor_4b_BorderColor: #bae8bc;--sapIndicationColor_4b_Hover_Background: #a7e2a9;--sapIndicationColor_5: #0070f2;--sapIndicationColor_5_Background: #0070f2;--sapIndicationColor_5_BorderColor: #0070f2;--sapIndicationColor_5_TextColor: #fff;--sapIndicationColor_5_Hover_Background: #0064d9;--sapIndicationColor_5_Active_Background: #fff;--sapIndicationColor_5_Active_BorderColor: #d9ebff;--sapIndicationColor_5_Active_TextColor: #0070f2;--sapIndicationColor_5_Selected_Background: #fff;--sapIndicationColor_5_Selected_BorderColor: #d9ebff;--sapIndicationColor_5_Selected_TextColor: #0070f2;--sapIndicationColor_5b: #d9ebff;--sapIndicationColor_5b_TextColor: #0067d9;--sapIndicationColor_5b_Background: #d9ebff;--sapIndicationColor_5b_BorderColor: #d9ebff;--sapIndicationColor_5b_Hover_Background: #c0deff;--sapIndicationColor_6: #046c7a;--sapIndicationColor_6_Background: #046c7a;--sapIndicationColor_6_BorderColor: #046c7a;--sapIndicationColor_6_TextColor: #fff;--sapIndicationColor_6_Hover_Background: #035661;--sapIndicationColor_6_Active_Background: #fff;--sapIndicationColor_6_Active_BorderColor: #cdf5ec;--sapIndicationColor_6_Active_TextColor: #046c7a;--sapIndicationColor_6_Selected_Background: #fff;--sapIndicationColor_6_Selected_BorderColor: #cdf5ec;--sapIndicationColor_6_Selected_TextColor: #046c7a;--sapIndicationColor_6b: #cdf5ec;--sapIndicationColor_6b_TextColor: #156b58;--sapIndicationColor_6b_Background: #cdf5ec;--sapIndicationColor_6b_BorderColor: #cdf5ec;--sapIndicationColor_6b_Hover_Background: #b8f1e4;--sapIndicationColor_7: #5d36ff;--sapIndicationColor_7_Background: #5d36ff;--sapIndicationColor_7_BorderColor: #5d36ff;--sapIndicationColor_7_TextColor: #fff;--sapIndicationColor_7_Hover_Background: #481cff;--sapIndicationColor_7_Active_Background: #fff;--sapIndicationColor_7_Active_BorderColor: #e2dbff;--sapIndicationColor_7_Active_TextColor: #5d36ff;--sapIndicationColor_7_Selected_Background: #fff;--sapIndicationColor_7_Selected_BorderColor: #e2dbff;--sapIndicationColor_7_Selected_TextColor: #5d36ff;--sapIndicationColor_7b: #e2dbff;--sapIndicationColor_7b_TextColor: #5f38ff;--sapIndicationColor_7b_Background: #e2dbff;--sapIndicationColor_7b_BorderColor: #e2dbff;--sapIndicationColor_7b_Hover_Background: #cdc2ff;--sapIndicationColor_8: #a100c2;--sapIndicationColor_8_Background: #a100c2;--sapIndicationColor_8_BorderColor: #a100c2;--sapIndicationColor_8_TextColor: #fff;--sapIndicationColor_8_Hover_Background: #8c00a9;--sapIndicationColor_8_Active_Background: #fff;--sapIndicationColor_8_Active_BorderColor: #f8d6ff;--sapIndicationColor_8_Active_TextColor: #a100c2;--sapIndicationColor_8_Selected_Background: #fff;--sapIndicationColor_8_Selected_BorderColor: #f8d6ff;--sapIndicationColor_8_Selected_TextColor: #a100c2;--sapIndicationColor_8b: #f8d6ff;--sapIndicationColor_8b_TextColor: #a100c2;--sapIndicationColor_8b_Background: #f8d6ff;--sapIndicationColor_8b_BorderColor: #f8d6ff;--sapIndicationColor_8b_Hover_Background: #f4bdff;--sapIndicationColor_9: #1d2d3e;--sapIndicationColor_9_Background: #1d2d3e;--sapIndicationColor_9_BorderColor: #1d2d3e;--sapIndicationColor_9_TextColor: #fff;--sapIndicationColor_9_Hover_Background: #15202d;--sapIndicationColor_9_Active_Background: #fff;--sapIndicationColor_9_Active_BorderColor: #d9d9d9;--sapIndicationColor_9_Active_TextColor: #1d2d3e;--sapIndicationColor_9_Selected_Background: #fff;--sapIndicationColor_9_Selected_BorderColor: #d9d9d9;--sapIndicationColor_9_Selected_TextColor: #1d2d3e;--sapIndicationColor_9b: #fff;--sapIndicationColor_9b_TextColor: #2e2e2e;--sapIndicationColor_9b_Background: #fff;--sapIndicationColor_9b_BorderColor: #d9d9d9;--sapIndicationColor_9b_Hover_Background: #f2f2f2;--sapIndicationColor_10: #45484a;--sapIndicationColor_10_Background: #83888b;--sapIndicationColor_10_BorderColor: #83888b;--sapIndicationColor_10_TextColor: #fff;--sapIndicationColor_10_Hover_Background: #767b7e;--sapIndicationColor_10_Active_Background: #fff;--sapIndicationColor_10_Active_BorderColor: #eaecee;--sapIndicationColor_10_Active_TextColor: #45484a;--sapIndicationColor_10_Selected_Background: #fff;--sapIndicationColor_10_Selected_BorderColor: #eaecee;--sapIndicationColor_10_Selected_TextColor: #45484a;--sapIndicationColor_10b: #eaecee;--sapIndicationColor_10b_TextColor: #464646;--sapIndicationColor_10b_Background: #eaecee;--sapIndicationColor_10b_BorderColor: #eaecee;--sapIndicationColor_10b_Hover_Background: #dcdfe3;--sapLegend_WorkingBackground: #fff;--sapLegend_NonWorkingBackground: #ebebeb;--sapLegend_CurrentDateTime: #a100c2;--sapLegendColor1: #c35500;--sapLegendColor2: #d23a0a;--sapLegendColor3: #df1278;--sapLegendColor4: #840606;--sapLegendColor5: #cc00dc;--sapLegendColor6: #0057d2;--sapLegendColor7: #07838f;--sapLegendColor8: #188918;--sapLegendColor9: #5b738b;--sapLegendColor10: #7800a4;--sapLegendColor11: #a93e00;--sapLegendColor12: #aa2608;--sapLegendColor13: #ba066c;--sapLegendColor14: #8d2a00;--sapLegendColor15: #4e247a;--sapLegendColor16: #002a86;--sapLegendColor17: #035663;--sapLegendColor18: #1e592f;--sapLegendColor19: #1a4796;--sapLegendColor20: #470ced;--sapLegendBackgroundColor1: #ffef9f;--sapLegendBackgroundColor2: #feeae1;--sapLegendBackgroundColor3: #fbf6f8;--sapLegendBackgroundColor4: #fbebeb;--sapLegendBackgroundColor5: #ffe5fe;--sapLegendBackgroundColor6: #d1efff;--sapLegendBackgroundColor7: #c2fcee;--sapLegendBackgroundColor8: #f5fae5;--sapLegendBackgroundColor9: #f5f6f7;--sapLegendBackgroundColor10: #fff0fa;--sapLegendBackgroundColor11: #fff8d6;--sapLegendBackgroundColor12: #fff6f6;--sapLegendBackgroundColor13: #f7ebef;--sapLegendBackgroundColor14: #f1ecd5;--sapLegendBackgroundColor15: #f0e7f8;--sapLegendBackgroundColor16: #ebf8ff;--sapLegendBackgroundColor17: #dafdf5;--sapLegendBackgroundColor18: #ebf5cb;--sapLegendBackgroundColor19: #fafdff;--sapLegendBackgroundColor20: #eceeff;--sapChart_Background: #fff;--sapChart_ContrastTextShadow: 0 0 .0625rem rgba(0,0,0,.7);--sapChart_ContrastShadowColor: #fff;--sapChart_ContrastLineColor: #fff;--sapChart_LineColor_1: #e1e6eb;--sapChart_LineColor_2: #768da4;--sapChart_LineColor_3: #000001;--sapChart_Choropleth_Background: #edf0f3;--sapChart_ChoroplethRegion_Background: #758ca4;--sapChart_ChoroplethRegion_BorderColor: #edf0f3;--sapChart_Data_TextColor: #000;--sapChart_Data_ContrastTextColor: #fff;--sapChart_Data_InteractiveColor: #000001;--sapChart_Data_Active_Background: #dee2e5;--sapChart_IBCS_Actual: #233649;--sapChart_IBCS_Previous: #758ca4;--sapChart_IBCS_Good: #287a40;--sapChart_IBCS_Bad: #d00a0a;--sapChart_OrderedColor_1: #168eff;--sapChart_OrderedColor_2: #c87b00;--sapChart_OrderedColor_3: #75980b;--sapChart_OrderedColor_4: #df1278;--sapChart_OrderedColor_5: #8b47d7;--sapChart_OrderedColor_6: #049f9a;--sapChart_OrderedColor_7: #0070f2;--sapChart_OrderedColor_8: #cc00dc;--sapChart_OrderedColor_9: #798c77;--sapChart_OrderedColor_10: #da6c6c;--sapChart_OrderedColor_11: #5d36ff;--sapChart_OrderedColor_12: #a68a5b;--sapChart_Bad: #f53232;--sapChart_Critical: #e26300;--sapChart_Good: #30914c;--sapChart_Neutral: #758ca4;--sapChart_Sequence_1_Plus3: #8bc7ff;--sapChart_Sequence_1_Plus3_TextColor: #000;--sapChart_Sequence_1_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_1_Plus2: #62b3ff;--sapChart_Sequence_1_Plus2_TextColor: #000;--sapChart_Sequence_1_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_1_Plus1: #3fa2ff;--sapChart_Sequence_1_Plus1_TextColor: #000;--sapChart_Sequence_1_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_1: #168eff;--sapChart_Sequence_1_TextColor: #000;--sapChart_Sequence_1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_1_BorderColor: #0074e2;--sapChart_Sequence_1_Minus1: #0074e2;--sapChart_Sequence_1_Minus1_TextColor: #fff;--sapChart_Sequence_1_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_1_Minus2: #0065c3;--sapChart_Sequence_1_Minus2_TextColor: #fff;--sapChart_Sequence_1_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_1_Minus3: #0055a5;--sapChart_Sequence_1_Minus3_TextColor: #fff;--sapChart_Sequence_1_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_1_Minus4: #003b72;--sapChart_Sequence_1_Minus4_TextColor: #fff;--sapChart_Sequence_1_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_1_Minus5: #00305d;--sapChart_Sequence_1_Minus5_TextColor: #fff;--sapChart_Sequence_1_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_2_Plus3: #efbf72;--sapChart_Sequence_2_Plus3_TextColor: #000;--sapChart_Sequence_2_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_2_Plus2: #eaaa44;--sapChart_Sequence_2_Plus2_TextColor: #000;--sapChart_Sequence_2_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_2_Plus1: #e29419;--sapChart_Sequence_2_Plus1_TextColor: #000;--sapChart_Sequence_2_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_2: #c87b00;--sapChart_Sequence_2_TextColor: #000;--sapChart_Sequence_2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_2_BorderColor: #9f6200;--sapChart_Sequence_2_Minus1: #9f6200;--sapChart_Sequence_2_Minus1_TextColor: #fff;--sapChart_Sequence_2_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_2_Minus2: #7c4c00;--sapChart_Sequence_2_Minus2_TextColor: #fff;--sapChart_Sequence_2_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_2_Minus3: #623c00;--sapChart_Sequence_2_Minus3_TextColor: #fff;--sapChart_Sequence_2_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_2_Minus4: #492d00;--sapChart_Sequence_2_Minus4_TextColor: #fff;--sapChart_Sequence_2_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_2_Minus5: #2f1d00;--sapChart_Sequence_2_Minus5_TextColor: #fff;--sapChart_Sequence_2_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_3_Plus3: #b9d369;--sapChart_Sequence_3_Plus3_TextColor: #000;--sapChart_Sequence_3_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_3_Plus2: #a6c742;--sapChart_Sequence_3_Plus2_TextColor: #000;--sapChart_Sequence_3_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_3_Plus1: #8fad33;--sapChart_Sequence_3_Plus1_TextColor: #000;--sapChart_Sequence_3_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_3: #75980b;--sapChart_Sequence_3_TextColor: #000;--sapChart_Sequence_3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_3_BorderColor: #587208;--sapChart_Sequence_3_Minus1: #587208;--sapChart_Sequence_3_Minus1_TextColor: #fff;--sapChart_Sequence_3_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_3_Minus2: #3e5106;--sapChart_Sequence_3_Minus2_TextColor: #fff;--sapChart_Sequence_3_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_3_Minus3: #2c3904;--sapChart_Sequence_3_Minus3_TextColor: #fff;--sapChart_Sequence_3_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_3_Minus4: #212b03;--sapChart_Sequence_3_Minus4_TextColor: #fff;--sapChart_Sequence_3_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_3_Minus5: #161c02;--sapChart_Sequence_3_Minus5_TextColor: #fff;--sapChart_Sequence_3_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_4_Plus3: #f473b3;--sapChart_Sequence_4_Plus3_TextColor: #000;--sapChart_Sequence_4_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_4_Plus2: #f14d9e;--sapChart_Sequence_4_Plus2_TextColor: #000;--sapChart_Sequence_4_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_4_Plus1: #ee278a;--sapChart_Sequence_4_Plus1_TextColor: #000;--sapChart_Sequence_4_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_4: #df1278;--sapChart_Sequence_4_TextColor: #fff;--sapChart_Sequence_4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_4_BorderColor: #df1278;--sapChart_Sequence_4_Minus1: #b90f64;--sapChart_Sequence_4_Minus1_TextColor: #fff;--sapChart_Sequence_4_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_4_Minus2: #930c4f;--sapChart_Sequence_4_Minus2_TextColor: #fff;--sapChart_Sequence_4_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_4_Minus3: #770a40;--sapChart_Sequence_4_Minus3_TextColor: #fff;--sapChart_Sequence_4_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_4_Minus4: #51072c;--sapChart_Sequence_4_Minus4_TextColor: #fff;--sapChart_Sequence_4_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_4_Minus5: #3a051f;--sapChart_Sequence_4_Minus5_TextColor: #fff;--sapChart_Sequence_4_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_5_Plus3: #d5bcf0;--sapChart_Sequence_5_Plus3_TextColor: #000;--sapChart_Sequence_5_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_5_Plus2: #b994e0;--sapChart_Sequence_5_Plus2_TextColor: #000;--sapChart_Sequence_5_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_5_Plus1: #a679d8;--sapChart_Sequence_5_Plus1_TextColor: #000;--sapChart_Sequence_5_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_5: #8b47d7;--sapChart_Sequence_5_TextColor: #fff;--sapChart_Sequence_5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_5_BorderColor: #8b47d7;--sapChart_Sequence_5_Minus1: #7236b5;--sapChart_Sequence_5_Minus1_TextColor: #fff;--sapChart_Sequence_5_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_5_Minus2: #5e2c96;--sapChart_Sequence_5_Minus2_TextColor: #fff;--sapChart_Sequence_5_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_5_Minus3: #522682;--sapChart_Sequence_5_Minus3_TextColor: #fff;--sapChart_Sequence_5_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_5_Minus4: #46216f;--sapChart_Sequence_5_Minus4_TextColor: #fff;--sapChart_Sequence_5_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_5_Minus5: #341358;--sapChart_Sequence_5_Minus5_TextColor: #fff;--sapChart_Sequence_5_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_6_Plus3: #64ede9;--sapChart_Sequence_6_Plus3_TextColor: #000;--sapChart_Sequence_6_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_6_Plus2: #2ee0da;--sapChart_Sequence_6_Plus2_TextColor: #000;--sapChart_Sequence_6_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_6_Plus1: #05c7c1;--sapChart_Sequence_6_Plus1_TextColor: #000;--sapChart_Sequence_6_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_6: #049f9a;--sapChart_Sequence_6_TextColor: #000;--sapChart_Sequence_6_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_6_BorderColor: #05c7c1;--sapChart_Sequence_6_Minus1: #02837f;--sapChart_Sequence_6_Minus1_TextColor: #fff;--sapChart_Sequence_6_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_6_Minus2: #006663;--sapChart_Sequence_6_Minus2_TextColor: #fff;--sapChart_Sequence_6_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_6_Minus3: #00514f;--sapChart_Sequence_6_Minus3_TextColor: #fff;--sapChart_Sequence_6_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_6_Minus4: #003d3b;--sapChart_Sequence_6_Minus4_TextColor: #fff;--sapChart_Sequence_6_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_6_Minus5: #002322;--sapChart_Sequence_6_Minus5_TextColor: #fff;--sapChart_Sequence_6_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_7_Plus3: #68aeff;--sapChart_Sequence_7_Plus3_TextColor: #000;--sapChart_Sequence_7_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_7_Plus2: #4098ff;--sapChart_Sequence_7_Plus2_TextColor: #000;--sapChart_Sequence_7_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_7_Plus1: #1c85ff;--sapChart_Sequence_7_Plus1_TextColor: #000;--sapChart_Sequence_7_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_7: #0070f2;--sapChart_Sequence_7_TextColor: #fff;--sapChart_Sequence_7_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_7_BorderColor: #0070f2;--sapChart_Sequence_7_Minus1: #0062d3;--sapChart_Sequence_7_Minus1_TextColor: #fff;--sapChart_Sequence_7_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_7_Minus2: #0054b5;--sapChart_Sequence_7_Minus2_TextColor: #fff;--sapChart_Sequence_7_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_7_Minus3: #00418c;--sapChart_Sequence_7_Minus3_TextColor: #fff;--sapChart_Sequence_7_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_7_Minus4: #00244f;--sapChart_Sequence_7_Minus4_TextColor: #fff;--sapChart_Sequence_7_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_7_Minus5: #001b3a;--sapChart_Sequence_7_Minus5_TextColor: #fff;--sapChart_Sequence_7_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_8_Plus3: #f462ff;--sapChart_Sequence_8_Plus3_TextColor: #000;--sapChart_Sequence_8_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_8_Plus2: #f034ff;--sapChart_Sequence_8_Plus2_TextColor: #000;--sapChart_Sequence_8_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_8_Plus1: #ed0bff;--sapChart_Sequence_8_Plus1_TextColor: #000;--sapChart_Sequence_8_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_8: #cc00dc;--sapChart_Sequence_8_TextColor: #fff;--sapChart_Sequence_8_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_8_BorderColor: #cc00dc;--sapChart_Sequence_8_Minus1: #a600b3;--sapChart_Sequence_8_Minus1_TextColor: #fff;--sapChart_Sequence_8_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_8_Minus2: #80008a;--sapChart_Sequence_8_Minus2_TextColor: #fff;--sapChart_Sequence_8_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_8_Minus3: #6d0076;--sapChart_Sequence_8_Minus3_TextColor: #fff;--sapChart_Sequence_8_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_8_Minus4: #56005d;--sapChart_Sequence_8_Minus4_TextColor: #fff;--sapChart_Sequence_8_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_8_Minus5: #350039;--sapChart_Sequence_8_Minus5_TextColor: #fff;--sapChart_Sequence_8_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_9_Plus3: #bdc6bc;--sapChart_Sequence_9_Plus3_TextColor: #000;--sapChart_Sequence_9_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_9_Plus2: #b5bfb4;--sapChart_Sequence_9_Plus2_TextColor: #000;--sapChart_Sequence_9_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_9_Plus1: #97a695;--sapChart_Sequence_9_Plus1_TextColor: #000;--sapChart_Sequence_9_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_9: #798c77;--sapChart_Sequence_9_TextColor: #000;--sapChart_Sequence_9_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_9_BorderColor: #798c77;--sapChart_Sequence_9_Minus1: #667664;--sapChart_Sequence_9_Minus1_TextColor: #fff;--sapChart_Sequence_9_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_9_Minus2: #536051;--sapChart_Sequence_9_Minus2_TextColor: #fff;--sapChart_Sequence_9_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_9_Minus3: #404a3f;--sapChart_Sequence_9_Minus3_TextColor: #fff;--sapChart_Sequence_9_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_9_Minus4: #2d342c;--sapChart_Sequence_9_Minus4_TextColor: #fff;--sapChart_Sequence_9_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_9_Minus5: #1e231e;--sapChart_Sequence_9_Minus5_TextColor: #fff;--sapChart_Sequence_9_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_10_Plus3: #f1c6c6;--sapChart_Sequence_10_Plus3_TextColor: #000;--sapChart_Sequence_10_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_10_Plus2: #eaadad;--sapChart_Sequence_10_Plus2_TextColor: #000;--sapChart_Sequence_10_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_10_Plus1: #e28d8d;--sapChart_Sequence_10_Plus1_TextColor: #000;--sapChart_Sequence_10_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_10: #da6c6c;--sapChart_Sequence_10_TextColor: #000;--sapChart_Sequence_10_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_10_BorderColor: #b75757;--sapChart_Sequence_10_Minus1: #b75757;--sapChart_Sequence_10_Minus1_TextColor: #000;--sapChart_Sequence_10_Minus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_10_Minus2: #9d4343;--sapChart_Sequence_10_Minus2_TextColor: #fff;--sapChart_Sequence_10_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_10_Minus3: #803737;--sapChart_Sequence_10_Minus3_TextColor: #fff;--sapChart_Sequence_10_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_10_Minus4: #672c2c;--sapChart_Sequence_10_Minus4_TextColor: #fff;--sapChart_Sequence_10_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_10_Minus5: #562424;--sapChart_Sequence_10_Minus5_TextColor: #fff;--sapChart_Sequence_10_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_11_Plus3: #c0b0ff;--sapChart_Sequence_11_Plus3_TextColor: #000;--sapChart_Sequence_11_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_11_Plus2: #9b83ff;--sapChart_Sequence_11_Plus2_TextColor: #000;--sapChart_Sequence_11_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_11_Plus1: #8669ff;--sapChart_Sequence_11_Plus1_TextColor: #000;--sapChart_Sequence_11_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_11: #5d36ff;--sapChart_Sequence_11_TextColor: #fff;--sapChart_Sequence_11_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_11_BorderColor: #5d36ff;--sapChart_Sequence_11_Minus1: #4b25e7;--sapChart_Sequence_11_Minus1_TextColor: #fff;--sapChart_Sequence_11_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_11_Minus2: #3a17cd;--sapChart_Sequence_11_Minus2_TextColor: #fff;--sapChart_Sequence_11_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_11_Minus3: #2f13a8;--sapChart_Sequence_11_Minus3_TextColor: #fff;--sapChart_Sequence_11_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_11_Minus4: #250f83;--sapChart_Sequence_11_Minus4_TextColor: #fff;--sapChart_Sequence_11_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_11_Minus5: #180955;--sapChart_Sequence_11_Minus5_TextColor: #fff;--sapChart_Sequence_11_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_12_Plus3: #e4ddcf;--sapChart_Sequence_12_Plus3_TextColor: #000;--sapChart_Sequence_12_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_12_Plus2: #dacebb;--sapChart_Sequence_12_Plus2_TextColor: #000;--sapChart_Sequence_12_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_12_Plus1: #c4b293;--sapChart_Sequence_12_Plus1_TextColor: #000;--sapChart_Sequence_12_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_12: #a68a5b;--sapChart_Sequence_12_TextColor: #000;--sapChart_Sequence_12_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_12_BorderColor: #a68a5b;--sapChart_Sequence_12_Minus1: #8c744c;--sapChart_Sequence_12_Minus1_TextColor: #fff;--sapChart_Sequence_12_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_12_Minus2: #786441;--sapChart_Sequence_12_Minus2_TextColor: #fff;--sapChart_Sequence_12_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_12_Minus3: #5e4e33;--sapChart_Sequence_12_Minus3_TextColor: #fff;--sapChart_Sequence_12_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_12_Minus4: #433825;--sapChart_Sequence_12_Minus4_TextColor: #fff;--sapChart_Sequence_12_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_12_Minus5: #30271a;--sapChart_Sequence_12_Minus5_TextColor: #fff;--sapChart_Sequence_12_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Bad_Plus3: #fdcece;--sapChart_Sequence_Bad_Plus3_TextColor: #000;--sapChart_Sequence_Bad_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Bad_Plus2: #fa9d9d;--sapChart_Sequence_Bad_Plus2_TextColor: #000;--sapChart_Sequence_Bad_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Bad_Plus1: #f86c6c;--sapChart_Sequence_Bad_Plus1_TextColor: #000;--sapChart_Sequence_Bad_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Bad: #f53232;--sapChart_Sequence_Bad_TextColor: #000;--sapChart_Sequence_Bad_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Bad_BorderColor: #f53232;--sapChart_Sequence_Bad_Minus1: #d00a0a;--sapChart_Sequence_Bad_Minus1_TextColor: #fff;--sapChart_Sequence_Bad_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Bad_Minus2: #a90808;--sapChart_Sequence_Bad_Minus2_TextColor: #fff;--sapChart_Sequence_Bad_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Bad_Minus3: #830606;--sapChart_Sequence_Bad_Minus3_TextColor: #fff;--sapChart_Sequence_Bad_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Bad_Minus4: #570404;--sapChart_Sequence_Bad_Minus4_TextColor: #fff;--sapChart_Sequence_Bad_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Bad_Minus5: #320000;--sapChart_Sequence_Bad_Minus5_TextColor: #fff;--sapChart_Sequence_Bad_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Critical_Plus3: #ffb881;--sapChart_Sequence_Critical_Plus3_TextColor: #000;--sapChart_Sequence_Critical_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Critical_Plus2: #ff933f;--sapChart_Sequence_Critical_Plus2_TextColor: #000;--sapChart_Sequence_Critical_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Critical_Plus1: #ff760c;--sapChart_Sequence_Critical_Plus1_TextColor: #000;--sapChart_Sequence_Critical_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Critical: #e26300;--sapChart_Sequence_Critical_TextColor: #000;--sapChart_Sequence_Critical_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Critical_BorderColor: #e26300;--sapChart_Sequence_Critical_Minus1: #c35600;--sapChart_Sequence_Critical_Minus1_TextColor: #fff;--sapChart_Sequence_Critical_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Critical_Minus2: #aa4a00;--sapChart_Sequence_Critical_Minus2_TextColor: #fff;--sapChart_Sequence_Critical_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Critical_Minus3: #903f00;--sapChart_Sequence_Critical_Minus3_TextColor: #fff;--sapChart_Sequence_Critical_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Critical_Minus4: #6d3000;--sapChart_Sequence_Critical_Minus4_TextColor: #fff;--sapChart_Sequence_Critical_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Critical_Minus5: #492000;--sapChart_Sequence_Critical_Minus5_TextColor: #fff;--sapChart_Sequence_Critical_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Good_Plus3: #88d79f;--sapChart_Sequence_Good_Plus3_TextColor: #000;--sapChart_Sequence_Good_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Good_Plus2: #56c776;--sapChart_Sequence_Good_Plus2_TextColor: #000;--sapChart_Sequence_Good_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Good_Plus1: #3ab05c;--sapChart_Sequence_Good_Plus1_TextColor: #000;--sapChart_Sequence_Good_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Good: #30914c;--sapChart_Sequence_Good_TextColor: #000;--sapChart_Sequence_Good_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Good_BorderColor: #30914c;--sapChart_Sequence_Good_Minus1: #287a40;--sapChart_Sequence_Good_Minus1_TextColor: #fff;--sapChart_Sequence_Good_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Good_Minus2: #226736;--sapChart_Sequence_Good_Minus2_TextColor: #fff;--sapChart_Sequence_Good_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Good_Minus3: #1c542c;--sapChart_Sequence_Good_Minus3_TextColor: #fff;--sapChart_Sequence_Good_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Good_Minus4: #13391e;--sapChart_Sequence_Good_Minus4_TextColor: #fff;--sapChart_Sequence_Good_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Good_Minus5: #0a1e10;--sapChart_Sequence_Good_Minus5_TextColor: #fff;--sapChart_Sequence_Good_Minus5_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Neutral_Plus3: #edf0f3;--sapChart_Sequence_Neutral_Plus3_TextColor: #000;--sapChart_Sequence_Neutral_Plus3_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Neutral_Plus2: #c2ccd7;--sapChart_Sequence_Neutral_Plus2_TextColor: #000;--sapChart_Sequence_Neutral_Plus2_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Neutral_Plus1: #9aabbc;--sapChart_Sequence_Neutral_Plus1_TextColor: #000;--sapChart_Sequence_Neutral_Plus1_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Neutral: #758ca4;--sapChart_Sequence_Neutral_TextColor: #000;--sapChart_Sequence_Neutral_TextShadow: 0 0 .125rem #fff;--sapChart_Sequence_Neutral_BorderColor: #758ca4;--sapChart_Sequence_Neutral_Minus1: #5b728b;--sapChart_Sequence_Neutral_Minus1_TextColor: #fff;--sapChart_Sequence_Neutral_Minus1_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Neutral_Minus2: #495e74;--sapChart_Sequence_Neutral_Minus2_TextColor: #fff;--sapChart_Sequence_Neutral_Minus2_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Neutral_Minus3: #364a5f;--sapChart_Sequence_Neutral_Minus3_TextColor: #fff;--sapChart_Sequence_Neutral_Minus3_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Neutral_Minus4: #233649;--sapChart_Sequence_Neutral_Minus4_TextColor: #fff;--sapChart_Sequence_Neutral_Minus4_TextShadow: 0 0 .125rem #223548;--sapChart_Sequence_Neutral_Minus5: #1a2633;--sapChart_Sequence_Neutral_Minus5_TextColor: #fff;--sapChart_Sequence_Neutral_Minus5_TextShadow: 0 0 .125rem #223548;--sapBreakpoint_S_Min: 0;--sapBreakpoint_M_Min: 600px;--sapBreakpoint_L_Min: 1024px;--sapBreakpoint_XL_Min: 1440px;--sapSapThemeId: sap_horizon;--sapHighlightTextColor: #fff;--sapButton_Emphasized_FontWeight: bold;--sapShell_BackgroundGradient: linear-gradient(to bottom, #eff1f2, #eff1f2);--sapAt: @
}`;

    var defaultTheme = `:host{--ui5-avatar-hover-box-shadow-offset: 0px 0px 0px .0625rem var(--sapAvatar_Hover_BorderColor);--ui5-avatar-initials-color: var(--sapContent_ImagePlaceholderForegroundColor);--ui5-avatar-border-radius: var(--sapElement_BorderCornerRadius);--ui5-avatar-border-radius-img-deduction: .0625rem;--ui5-avatar-initials-border: .0625rem solid var(--sapAvatar_1_BorderColor);--ui5-avatar-optional-border: .0625rem solid var(--sapGroup_ContentBorderColor);--ui5-avatar-accent1: var(--sapAvatar_1_Background);--ui5-avatar-accent2: var(--sapAvatar_2_Background);--ui5-avatar-accent3: var(--sapAvatar_3_Background);--ui5-avatar-accent4: var(--sapAvatar_4_Background);--ui5-avatar-accent5: var(--sapAvatar_5_Background);--ui5-avatar-accent6: var(--sapAvatar_6_Background);--ui5-avatar-accent7: var(--sapAvatar_7_Background);--ui5-avatar-accent8: var(--sapAvatar_8_Background);--ui5-avatar-accent9: var(--sapAvatar_9_Background);--ui5-avatar-accent10: var(--sapAvatar_10_Background);--ui5-avatar-placeholder: var(--sapContent_ImagePlaceholderBackground);--ui5-avatar-accent1-color: var(--sapAvatar_1_TextColor);--ui5-avatar-accent2-color: var(--sapAvatar_2_TextColor);--ui5-avatar-accent3-color: var(--sapAvatar_3_TextColor);--ui5-avatar-accent4-color: var(--sapAvatar_4_TextColor);--ui5-avatar-accent5-color: var(--sapAvatar_5_TextColor);--ui5-avatar-accent6-color: var(--sapAvatar_6_TextColor);--ui5-avatar-accent7-color: var(--sapAvatar_7_TextColor);--ui5-avatar-accent8-color: var(--sapAvatar_8_TextColor);--ui5-avatar-accent9-color: var(--sapAvatar_9_TextColor);--ui5-avatar-accent10-color: var(--sapAvatar_10_TextColor);--ui5-avatar-placeholder-color: var(--ui5-avatar-initials-color);--ui5-avatar-accent1-border-color: var(--sapAvatar_1_BorderColor);--ui5-avatar-accent2-border-color: var(--sapAvatar_2_BorderColor);--ui5-avatar-accent3-border-color: var(--sapAvatar_3_BorderColor);--ui5-avatar-accent4-border-color: var(--sapAvatar_4_BorderColor);--ui5-avatar-accent5-border-color: var(--sapAvatar_5_BorderColor);--ui5-avatar-accent6-border-color: var(--sapAvatar_6_BorderColor);--ui5-avatar-accent7-border-color: var(--sapAvatar_7_BorderColor);--ui5-avatar-accent8-border-color: var(--sapAvatar_8_BorderColor);--ui5-avatar-accent9-border-color: var(--sapAvatar_9_BorderColor);--ui5-avatar-accent10-border-color: var(--sapAvatar_10_BorderColor);--_ui5_avatar_outline: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);--_ui5_avatar_focus_offset: .1875rem;--_ui5_avatar_overflow_button_focus_offset: .0625rem;--_ui5_avatar_fontsize_XS: 1rem;--_ui5_avatar_fontsize_S: 1.125rem;--_ui5_avatar_fontsize_M: 1.5rem;--_ui5_avatar_fontsize_L: 2.25rem;--_ui5_avatar_fontsize_XL: 3rem;--_ui5_avatar_icon_XS: var(--_ui5_avatar_fontsize_XS);--_ui5_avatar_icon_S: var(--_ui5_avatar_fontsize_S);--_ui5_avatar_icon_M: var(--_ui5_avatar_fontsize_M);--_ui5_avatar_icon_L: var(--_ui5_avatar_fontsize_L);--_ui5_avatar_icon_XL: var(--_ui5_avatar_fontsize_XL);--_ui5_avatar_group_button_focus_border: none;--_ui5_avatar_group_padding: .3rem;--_ui5_avatar_group_focus_border_radius_xs: 1rem;--_ui5_avatar_group_focus_border_radius_s: 1.5rem;--_ui5_avatar_group_focus_border_radius_m: 2rem;--_ui5_avatar_group_focus_border_radius_l: 2.5rem;--_ui5_avatar_group_focus_border_radius_xl: 3.5rem;--_ui5-tag-height: 1rem;--_ui5-tag-padding-inline-icon-only: .313rem;--_ui5-tag-text-padding: .1875rem .25rem;--_ui5-tag-text-transform: none;--_ui5-tag-icon-width: .75rem;--_ui5-tag-icon-gap: .25rem;--_ui5-tag-font-weight: normal;--_ui5-tag-letter-spacing: normal;--ui5-tag-text-shadow: var(--sapContent_TextShadow);--ui5-tag-contrast-text-shadow: var(--sapContent_ContrastTextShadow);--ui5-tag-information-text-shadow: var(--ui5-tag-text-shadow);--ui5-tag-set2-color-scheme-1-color: var(--sapIndicationColor_1b_TextColor);--ui5-tag-set2-color-scheme-1-background: var(--sapIndicationColor_1b_Background);--ui5-tag-set2-color-scheme-1-border: var(--sapIndicationColor_1b_BorderColor);--ui5-tag-set2-color-scheme-1-hover-background: var(--sapIndicationColor_1b_Hover_Background);--ui5-tag-set2-color-scheme-1-active-color: var(--sapIndicationColor_1_Active_TextColor);--ui5-tag-set2-color-scheme-1-active-background: var(--sapIndicationColor_1_Active_Background);--ui5-tag-set2-color-scheme-1-active-border: var(--sapIndicationColor_1_Active_BorderColor);--ui5-tag-set2-color-scheme-2-color: var(--sapIndicationColor_2b_TextColor);--ui5-tag-set2-color-scheme-2-background: var(--sapIndicationColor_2b_Background);--ui5-tag-set2-color-scheme-2-border: var(--sapIndicationColor_2b_BorderColor);--ui5-tag-set2-color-scheme-2-hover-background: var(--sapIndicationColor_2b_Hover_Background);--ui5-tag-set2-color-scheme-2-active-color: var(--sapIndicationColor_2_Active_TextColor);--ui5-tag-set2-color-scheme-2-active-background: var(--sapIndicationColor_2_Active_Background);--ui5-tag-set2-color-scheme-2-active-border: var(--sapIndicationColor_2_Active_BorderColor);--ui5-tag-set2-color-scheme-3-color: var(--sapIndicationColor_3b_TextColor);--ui5-tag-set2-color-scheme-3-background: var(--sapIndicationColor_3b_Background);--ui5-tag-set2-color-scheme-3-border: var(--sapIndicationColor_3b_BorderColor);--ui5-tag-set2-color-scheme-3-hover-background: var(--sapIndicationColor_3b_Hover_Background);--ui5-tag-set2-color-scheme-3-active-color: var(--sapIndicationColor_3_Active_TextColor);--ui5-tag-set2-color-scheme-3-active-background: var(--sapIndicationColor_3_Active_Background);--ui5-tag-set2-color-scheme-3-active-border: var(--sapIndicationColor_3_Active_BorderColor);--ui5-tag-set2-color-scheme-4-color: var(--sapIndicationColor_4b_TextColor);--ui5-tag-set2-color-scheme-4-background: var(--sapIndicationColor_4b_Background);--ui5-tag-set2-color-scheme-4-border: var(--sapIndicationColor_4b_BorderColor);--ui5-tag-set2-color-scheme-4-hover-background: var(--sapIndicationColor_4b_Hover_Background);--ui5-tag-set2-color-scheme-4-active-color: var(--sapIndicationColor_4_Active_TextColor);--ui5-tag-set2-color-scheme-4-active-background: var(--sapIndicationColor_4_Active_Background);--ui5-tag-set2-color-scheme-4-active-border: var(--sapIndicationColor_4_Active_BorderColor);--ui5-tag-set2-color-scheme-5-color: var(--sapIndicationColor_5b_TextColor);--ui5-tag-set2-color-scheme-5-background: var(--sapIndicationColor_5b_Background);--ui5-tag-set2-color-scheme-5-border: var(--sapIndicationColor_5b_BorderColor);--ui5-tag-set2-color-scheme-5-hover-background: var(--sapIndicationColor_5b_Hover_Background);--ui5-tag-set2-color-scheme-5-active-color: var(--sapIndicationColor_5_Active_TextColor);--ui5-tag-set2-color-scheme-5-active-background: var(--sapIndicationColor_5_Active_Background);--ui5-tag-set2-color-scheme-5-active-border: var(--sapIndicationColor_5_Active_BorderColor);--ui5-tag-set2-color-scheme-6-color: var(--sapIndicationColor_6b_TextColor);--ui5-tag-set2-color-scheme-6-background: var(--sapIndicationColor_6b_Background);--ui5-tag-set2-color-scheme-6-border: var(--sapIndicationColor_6b_BorderColor);--ui5-tag-set2-color-scheme-6-hover-background: var(--sapIndicationColor_6b_Hover_Background);--ui5-tag-set2-color-scheme-6-active-color: var(--sapIndicationColor_6_Active_TextColor);--ui5-tag-set2-color-scheme-6-active-background: var(--sapIndicationColor_6_Active_Background);--ui5-tag-set2-color-scheme-6-active-border: var(--sapIndicationColor_6_Active_BorderColor);--ui5-tag-set2-color-scheme-7-color: var(--sapIndicationColor_7b_TextColor);--ui5-tag-set2-color-scheme-7-background: var(--sapIndicationColor_7b_Background);--ui5-tag-set2-color-scheme-7-border: var(--sapIndicationColor_7b_BorderColor);--ui5-tag-set2-color-scheme-7-hover-background: var(--sapIndicationColor_7b_Hover_Background);--ui5-tag-set2-color-scheme-7-active-color: var(--sapIndicationColor_7_Active_TextColor);--ui5-tag-set2-color-scheme-7-active-background: var(--sapIndicationColor_7_Active_Background);--ui5-tag-set2-color-scheme-7-active-border: var(--sapIndicationColor_7_Active_BorderColor);--ui5-tag-set2-color-scheme-8-color: var(--sapIndicationColor_8b_TextColor);--ui5-tag-set2-color-scheme-8-background: var(--sapIndicationColor_8b_Background);--ui5-tag-set2-color-scheme-8-border: var(--sapIndicationColor_8b_BorderColor);--ui5-tag-set2-color-scheme-8-hover-background: var(--sapIndicationColor_8b_Hover_Background);--ui5-tag-set2-color-scheme-8-active-color: var(--sapIndicationColor_8_Active_TextColor);--ui5-tag-set2-color-scheme-8-active-background: var(--sapIndicationColor_8_Active_Background);--ui5-tag-set2-color-scheme-8-active-border: var(--sapIndicationColor_8_Active_BorderColor);--ui5-tag-set2-color-scheme-9-color: var(--sapIndicationColor_9b_TextColor);--ui5-tag-set2-color-scheme-9-background: var(--sapIndicationColor_9b_Background);--ui5-tag-set2-color-scheme-9-border: var(--sapIndicationColor_9b_BorderColor);--ui5-tag-set2-color-scheme-9-hover-background: var(--sapIndicationColor_9b_Hover_Background);--ui5-tag-set2-color-scheme-9-active-color: var(--sapIndicationColor_9_Active_TextColor);--ui5-tag-set2-color-scheme-9-active-background: var(--sapIndicationColor_9_Active_Background);--ui5-tag-set2-color-scheme-9-active-border: var(--sapIndicationColor_9_Active_BorderColor);--ui5-tag-set2-color-scheme-10-color: var(--sapIndicationColor_10b_TextColor);--ui5-tag-set2-color-scheme-10-background: var(--sapIndicationColor_10b_Background);--ui5-tag-set2-color-scheme-10-border: var(--sapIndicationColor_10b_BorderColor);--ui5-tag-set2-color-scheme-10-hover-background: var(--sapIndicationColor_10b_Hover_Background);--ui5-tag-set2-color-scheme-10-active-color: var(--sapIndicationColor_10_Active_TextColor);--ui5-tag-set2-color-scheme-10-active-background: var(--sapIndicationColor_10_Active_Background);--ui5-tag-set2-color-scheme-10-active-border: var(--sapIndicationColor_10_Active_BorderColor);--_ui5-tag-height_size_l: 1.5rem;--_ui5-tag-min-width_size_l: 1.75rem;--_ui5-tag-font-size_size_l: 1.25rem;--_ui5-tag-icon_min_width_size_l: 1.25rem;--_ui5-tag-icon_min_height_size_l: 1.25rem;--_ui5-tag-icon_height_size_l: 1.25rem;--_ui5-tag-text_padding_size_l: .125rem .25rem;--_ui5_bar_base_height: var(--_ui5-compact-size, 2.5rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_bar_subheader_height: var(--_ui5-compact-size, 2.25rem)  var(--_ui5-cozy-size, 3rem);--_ui5_bar-start-container-padding-start: 1rem;--_ui5_bar-mid-container-padding-start-end: .5rem;--_ui5_bar-end-container-padding-end: 1rem;--_ui5_bar_subheader_margin-top: -.0625rem;--_ui5_breadcrumbs_current_location_color: var(--sapTextColor);--_ui5_breadcrumbs_separator_color: var(--sapTextColor);--_ui5_breadcrumbs_margin: 0 0 .5rem 0;--_ui5_busy_indicator_color: var(--sapContent_BusyColor);--_ui5_busy_indicator_focus_outline: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);--_ui5-button-badge-diameter: var(--_ui5-compact-size, .625rem)  var(--_ui5-cozy-size, .75rem);--_ui5-calendar-legend-root-padding: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .75rem);--_ui5-calendar-legend-root-width: var(--_ui5-compact-size, 16.75rem)  var(--_ui5-cozy-size, 18.5rem);--_ui5-calendar-legend-item-box-margin: .25rem;--_ui5-calendar-legend-item-root-focus-border: var(--sapContent_FocusWidth) solid var(--sapContent_FocusColor);--_ui5-calendar-legend-item-root-focus-border-radius: .25rem;--_ui5-calendar-legend-item-root-width: 7.75rem;--_ui5-calendar-legend-item-box-dot-display: block;--_ui5_card_box_shadow: var(--sapContent_Shadow0);--_ui5_card_hover_box_shadow: var(--sapContent_Shadow2);--_ui5_card_border: none;--_ui5_card_border-radius: var(--sapTile_BorderCornerRadius);--_ui5_card_header_padding: 1rem 1rem .75rem 1rem;--_ui5_card_header_hover_bg: var(--sapTile_Hover_Background);--_ui5_card_header_active_bg: var(--sapTile_Active_Background);--_ui5_card_header_border: none;--_ui5_card_header_border_color: var(--sapTile_SeparatorColor);--_ui5_card_header_focus_border: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);--_ui5_card_header_focus_radius: var(--_ui5_card_border-radius);--_ui5_card_header_focus_bottom_radius: 0px;--_ui5_card_header_focus_offset: 1px;--_ui5_card_header_title_font_family: var(--sapFontHeaderFamily);--_ui5_card_header_title_font_size: var(--sapFontHeader6Size);--_ui5_card_header_title_font_weight: normal;--_ui5_card_header_subtitle_margin_top: .25rem;--ui5_carousel_background_color_solid: var(--sapGroup_ContentBackground);--ui5_carousel_background_color_translucent: var(--sapBackgroundColor);--ui5_carousel_button_size: 2.25rem;--ui5_carousel_inactive_dot_size: .25rem;--ui5_carousel_inactive_dot_margin: 0 .375rem;--ui5_carousel_inactive_dot_border: 1px solid var(--sapContent_ForegroundBorderColor);--ui5_carousel_inactive_dot_background: var(--sapContent_ForegroundBorderColor);--ui5_carousel_active_dot_border: 1px solid var(--sapContent_Selected_ForegroundColor);--ui5_carousel_active_dot_background: var(--sapContent_Selected_ForegroundColor);--ui5_carousel_navigation_button_active_box_shadow: none;--_ui5_checkbox_wrapper_padding: var(--_ui5-compact-size, var(--_ui5_checkbox_compact_wrapper_padding))  var(--_ui5-cozy-size, .6875rem);--_ui5_checkbox_transition: unset;--_ui5_checkbox_disabled_opacity: var(--sapContent_DisabledOpacity);--_ui5_checkbox_border_radius: 0;--_ui5_checkbox_hover_background: var(--sapField_Selector_Hover_Background);--_ui5_checkbox_active_background: var(--sapContent_Selected_Hover_Background);--_ui5_checkbox_checkmark_warning_color: var(--sapField_WarningColor);--_ui5_checkbox_inner_warning_color: var(--sapField_WarningColor);--_ui5_checkbox_inner_information_color: var(--sapField_InformationColor);--_ui5_checkbox_checkmark_color: var(--sapContent_Selected_ForegroundColor);--_ui5_checkbox_focus_position: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_checkbox_focus_outline: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);--_ui5_checkbox_focus_border_radius: .5rem;--_ui5_checkbox_outer_hover_background: transparent;--_ui5_checkbox_inner_width_height: var(--_ui5-compact-size, var(--_ui5_checkbox_compact_inner_size))  var(--_ui5-cozy-size, 1.5714em);--_ui5_checkbox_inner_border: solid var(--sapField_BorderWidth) var(--sapField_BorderColor);--_ui5_checkbox_inner_hover_border_color: var(--sapField_Hover_BorderColor);--_ui5_checkbox_inner_hover_checked_border_color: var(--sapField_Hover_BorderColor);--_ui5_checkbox_inner_selected_border_color: var(--sapField_BorderColor);--_ui5_checkbox_inner_disabled_border_color: var(--sapField_BorderColor);--_ui5_checkbox_inner_active_border_color: var(--sapField_Hover_BorderColor);--_ui5_checkbox_inner_border_radius: var(--sapField_BorderCornerRadius);--_ui5_checkbox_inner_error_border: var(--sapField_InvalidBorderWidth) solid var(--sapField_InvalidColor);--_ui5_checkbox_inner_warning_border: var(--sapField_WarningBorderWidth) solid var(--sapField_WarningColor);--_ui5_checkbox_inner_information_border: var(--sapField_InformationBorderWidth) solid var(--sapField_InformationColor);--_ui5_checkbox_inner_warning_background_hover: var(--sapField_Selector_Hover_WarningBackground);--_ui5_checkbox_inner_error_background_hover: var(--sapField_Selector_Hover_InvalidBackground);--_ui5_checkbox_inner_success_background_hover: var(--sapField_Selector_Hover_SuccessBackground);--_ui5_checkbox_inner_information_background_hover: var(--sapField_Selector_Hover_InformationBackground);--_ui5_checkbox_inner_success_border: var(--sapField_SuccessBorderWidth) solid var(--sapField_SuccessColor);--_ui5_checkbox_inner_readonly_border: var(--sapElement_BorderWidth) var(--sapField_ReadOnly_BorderColor) dashed;--_ui5_checkbox_inner_background: var(--sapField_Background);--_ui5_checkbox_wrapped_focus_padding: .5rem;--_ui5_checkbox_wrapped_focus_inset_block: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, var(--_ui5_checkbox_focus_position));--_ui5_checkbox_compact_wrapper_padding: .5rem;--_ui5_checkbox_compact_width_height: 2rem;--_ui5_checkbox_compact_inner_size: 1.1429em;--_ui5_checkbox_compact_focus_position: .375rem;--_ui5_checkbox_label_color: var(--sapField_TextColor);--_ui5_checkbox_label_offset: var(--_ui5-compact-size, var(--_ui5_checkbox_compact_wrapper_padding))  var(--_ui5-cozy-size, var(--_ui5_checkbox_wrapper_padding));--_ui5_checkbox_disabled_label_color: var(--sapContent_LabelColor);--_ui5_checkbox_default_focus_border: none;--_ui5_checkbox_focus_outline_display: block;--_ui5_checkbox_right_focus_distance: .3125rem;--_ui5_checkbox_icon_size: var(--_ui5-compact-size, .8571em)  var(--_ui5-cozy-size, 1.1429em);--_ui5_color-palette-item-after-focus-border-radius: .3125rem;--_ui5_color-palette-item-hover-margin: var(--_ui5-compact-size, .0625rem)  var(--_ui5-cozy-size, .0625rem);--_ui5_color-palette-row-height: var(--_ui5-compact-size, 7.5rem)  var(--_ui5-cozy-size, 9.5rem);--_ui5_color-palette-button-height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_color-palette-item-before-focus-color: .125rem solid var(--sapContent_FocusColor);--_ui5_color-palette-item-before-focus-inset: var(--_ui5-compact-size, -.25rem)  var(--_ui5-cozy-size, -.3125rem);--_ui5_color-palette-item-before-focus-hover-inset: -.0625rem;--_ui5_color-palette-item-after-focus-color: .0625rem solid var(--sapContent_ContrastFocusColor);--_ui5_color-palette-item-after-focus-inset: .0625rem;--_ui5_color-palette-item-after-focus-hover-inset: .0625rem;--_ui5_color-palette-item-before-focus-border-radius: .4375rem;--_ui5_color-palette-item-outer-border-radius: .25rem;--_ui5_color-palette-item-inner-border-radius: .1875rem;--_ui5_color-palette-item-hover-outer-border-radius: .4375rem;--_ui5_color-palette-item-hover-inner-border-radius: .375rem;--_ui5_color-palette-item-selected-focused-border-before: -.0625rem;--_ui5_color-palette-item-after-focus-not-selected-border: none;--_ui5_color-palette-item-after-not-focus-color: .0625rem solid var(--sapGroup_ContentBackground);--_ui5_color-palette-item-selected-focused-border: none;--_ui5-color-palette-item-mobile-focus-inset: 0px;--_ui5_color-palette-item-mobile-focus-sides-inset: -.375rem -.375rem;--_ui5_color-palette-item-after-mobile-focus-border: none;--_ui5-color-palette-item-background-color: transparent;--_ui5_color_picker_slider_handle_box_shadow: inset 0 0 0 .125rem var(--sapContent_ContrastShadowColor);--_ui5_color_picker_slider_handle_border: .125rem solid var(--sapField_BorderColor);--_ui5_color_picker_slider_handle_outline_hover: .125rem solid var(--sapContent_FocusColor);--_ui5_color_picker_slider_handle_outline_focus: .125rem solid var(--sapContent_FocusColor);--_ui5_color_picker_slider_handle_inner_border_color: #fff;--_ui5_color_picker_circle_outer_border: .0625rem solid var(--sapContent_ContrastShadowColor);--_ui5_color_picker_circle_inner_border: var(--sapField_Picker_BorderWidth) solid var(--sapField_BorderColor);--_ui5_color_picker_circle_inner_circle_size: .5625rem;--_ui5_color_picker_slider_handle_inline_focus: 1px solid var(--sapContent_ContrastFocusColor);--_ui5_color_picker_slider_handle_container_margin_top: none;--_ui5-datepicker_border_radius: .25rem;--_ui5-datepicker-hover-background: var(--sapField_Hover_Background);--_ui5_daypicker_item_margin: 2px;--_ui5_daypicker_item_border: none;--_ui5_daypicker_item_selected_border_color: var(--sapList_Background);--_ui5_daypicker_daynames_container_height: 2rem;--_ui5_daypicker_weeknumbers_container_padding_top: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2rem);--_ui5_daypicker_item_othermonth_background_color: var(--sapList_Background);--_ui5_daypicker_item_othermonth_color: var(--sapContent_LabelColor);--_ui5_daypicker_item_othermonth_hover_color: var(--sapContent_LabelColor);--_ui5_daypicker_item_border_radius: .4375rem;--_ui5_daypicker_dayname_color: var(--sapContent_LabelColor);--_ui5_daypicker_weekname_color: var(--sapContent_LabelColor);--_ui5_daypicker_item_now_selected_outline_offset: -.25rem;--_ui5_daypicker_item_selected_background: transparent;--_ui5_daypicker_item_selected_daytext_hover_background: transparent;--_ui5_daypicker_item_border_radius_focus_after: .1875rem;--_ui5_daypicker_item_selected_between_border: .5rem;--_ui5_daypicker_item_selected_between_background: var(--sapList_SelectionBackgroundColor);--_ui5_daypicker_item_selected_between_text_font: var(--sapFontFamily);--_ui5_daypicker_item_selected_between_hover_background: var(--sapList_Hover_SelectionBackground);--_ui5_daypicker_item_now_box_shadow: inset 0 0 0 .35rem var(--sapList_Background);--_ui5_daypicker_item_selected_text_outline: .0625rem solid var(--sapContent_FocusColor);--_ui5_daypicker_item_now_not_selected_inset: 0;--_ui5_daypicker_item_now_inset: .3125rem;--_ui5_daypicker_item_now_border_color: var(--sapLegend_CurrentDateTime);--_ui5_daypicker_item_weeekend_filter: brightness(105%);--_ui5_daypicker_item_selected_hover: var(--sapList_Hover_Background);--_ui5_daypicker_item_border_radius_item: .5rem;--_ui5_daypicker_two_calendar_item_now_inset: .3125rem;--_ui5_daypicker_item_selected__secondary_type_text_outline: .0625rem solid var(--sapContent_FocusColor);--_ui5_daypicker_two_calendar_item_now_day_text_content: "";--_ui5_daypicker_two_calendar_item_now_selected_border_width: .125rem;--_ui5_daypicker_two_calendar_item_border_radius: .5rem;--_ui5_daypicker_two_calendar_item_border_focus_border_radius: .375rem;--_ui5_daypicker_two_calendar_item_no_selected_inset: 0;--_ui5_daypicker_two_calendar_item_selected_now_border_radius_focus: .1875rem;--_ui5_daypicker_two_calendar_item_no_selected_focus_inset: .1875rem;--_ui5_daypicker_two_calendar_item_no_select_focus_border_radius: .3125rem;--_ui5_dp_two_calendar_item_secondary_text_border_radios: .25rem;--_ui5_daypicker_two_calendar_item_now_selected_border_inset: .125rem;--_ui5_daypicker_special_day_top: var(--_ui5-compact-size, 1.625rem)  var(--_ui5-cozy-size, 2.5rem);--_ui5_daypicker_special_day_border_bottom_radius: .5rem;--_ui5_daypicker_special_day_before_border_color: var(--sapList_Background);--_ui5_daypicker_selected_item_special_day_width: calc(100% - .125rem) ;--_ui5_daypicker_selected_item_now_special_day_top: var(--_ui5-compact-size, 1.5625rem)  var(--_ui5-cozy-size, 2.4375rem);--_ui5_daypicker_selected_item_now_special_day_width: calc(100% - .1875rem) ;--_ui5_daypicker_selected_item_now_special_day_border_bottom_radius: 0;--_ui5-daypicker_item_selected_now_border_radius: .5rem;--_ui5_daypicker_selected_item_now_special_day_border_bottom_radius_alternate: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .5rem);--_ui5_daypicker_two_calendar_item_margin_bottom: var(--_ui5-compact-size, 0)  var(--_ui5-cozy-size, 0);--_ui5_daypicker_twocalendar_item_special_day_now_inset: .3125rem;--_ui5_daypicker_twocalendar_item_special_day_now_border_radius: .25rem;--_ui5_daypicker_item_now_focus_margin: 0;--_ui5_daypicker_special_day_border_top: none;--_ui5_daypicker_special_day_selected_border_radius_bottom: .25rem;--_ui5_daypicker_specialday_focused_top: var(--_ui5-compact-size, 1.3125rem)  var(--_ui5-cozy-size, 2.125rem);--_ui5_daypicker_specialday_focused_width: calc(100% - .75rem) ;--_ui5_daypicker_specialday_focused_border_bottom: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, 0);--_ui5_daypicker_item_now_specialday_top: var(--_ui5-compact-size, 1.4375rem)  var(--_ui5-cozy-size, 2.3125rem);--_ui5_daypicker_item_now_specialday_width: calc(100% - .5rem) ;--_ui5_daypicker_twocalendar_item_special_day_after_border_width: .125rem;--_ui5_daypicker_twocalendar_item_special_day_dot: .375rem;--_ui5_daypicker_twocalendar_item_special_day_top: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 2rem);--_ui5_daypicker_twocalendar_item_special_day_right: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.4375rem);--_ui5_daypicker_item_selected_border: .0625rem solid var(--sapList_SelectionBorderColor);--_ui5_daypicker_item_not_selected_focus_border: .125rem solid var(--sapContent_FocusColor);--_ui5_daypicker_item_selected_focus_color: var(--sapContent_FocusColor);--_ui5_daypicker_item_selected_focus_width: .125rem;--_ui5_daypicker_item_no_selected_inset: .375rem;--_ui5_daypicker_item_now_border_focus_after: .125rem solid var(--sapContent_FocusColor);--_ui5_daypicker_item_now_border_radius_focus_after: .3125rem;--_ui5_day_picker_item_selected_now_border_focus: .125rem solid var(--sapContent_FocusColor);--_ui5_day_picker_item_selected_now_border_radius_focus: .1875rem;--_ui5_daypicker_item_selected_text_font: var(--sapFontBoldFamily);--_ui5_daypicker_item_now_selected_between_inset: .25rem;--_ui5_daypicker_item_now_selected_between_border: .0625rem solid var(--sapContent_Selected_ForegroundColor);--_ui5_daypicker_item_now_selected_between_border_radius: .1875rem;--_ui5_daypicker_item_select_between_border: 1px solid var(--sapContent_Selected_ForegroundColor);--_ui5-dp-item_withsecondtype_border: .25rem;--_ui5_dialog_header_state_line_height: .0625rem;--_ui5_dialog_focus_outline_offset: .0625rem;--_ui5_dialog_resizable_bottom_right_radius: 1.75rem;--_ui5_file_uploader_display_input_width: calc(100% - var(--_ui5_input_icon_width));--_ui5_file_uploader_tokenizer_width: calc(100% - 2 * var(--_ui5_input_icon_width) - var(--_ui5_input_inner_space_to_tokenizer));--_ui5_table_cell_valign: center;--_ui5_table_cell_min_width: 2.75rem;--_ui5_table_navigated_cell_width: .25rem;--_ui5_first_table_cell_horizontal_padding: 1rem;--_ui5_table_cell_horizontal_padding: .5rem;--_ui5_table_cell_vertical_padding: .25rem;--_ui5_table_row_actions_gap: .25rem;--_ui5_table_row_alternating_background: var(--sapTableRow_AlternatingBackground, var(--sapList_AlternatingBackground));--_ui5_table_row_alternating_hover_background: var(--sapTableRow_AlternatingHoverBackground, var(--sapList_Hover_Background));--_ui5_table_row_alternating_selection_background: var(--sapTableRow_AlternatingSelectionBackground, var(--sapList_SelectionBackgroundColor));--_ui5_table_row_alternating_selection_hover_background: var(--sapTableRow_AlternatingSelectionHoverBackground, var(--sapList_Hover_SelectionBackground));--ui5-group-header-listitem-background-color: var(--sapList_GroupHeaderBackground);--ui5-icon-focus-border-radius: .25rem;--_ui5_input_width: 13.125rem;--_ui5_input_min_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_input_min_width_tokenizer_available: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_input_height: var(--_ui5-compact-size, var(--sapElement_Compact_Height))  var(--_ui5-cozy-size, var(--sapElement_Height));--_ui5_input_margin_top_bottom: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .25rem);--_ui5_input_hover_border: none;--_ui5_input_value_state_error_hover_background: var(--sapField_Hover_Background);--_ui5_input_background_color: var(--sapField_Background);--_ui5_input_border_radius: var(--sapField_BorderCornerRadius);--_ui5_input_focus_border_radius: .25rem;--_ui5_input_readonly_focus_border_radius: 0;--_ui5-input-border: none;--_ui5_input_placeholder_style: italic;--_ui5_input_placeholder_color: var(--sapField_PlaceholderTextColor);--_ui5_input_bottom_border_height: 0;--_ui5_input_bottom_border_color: transparent;--_ui5_input_focused_border_color: var(--sapField_Hover_BorderColor);--_ui5_input_state_border_width: .125rem;--_ui5_input_information_border_width: .125rem;--_ui5_input_error_font_weight: normal;--_ui5_input_warning_font_weight: normal;--_ui5_input_focus_border_width: 1px;--_ui5_input_error_warning_border_style: none;--_ui5_input_error_warning_font_style: inherit;--_ui5_input_error_warning_text_indent: 0;--_ui5_input_disabled_border_color: var(--sapField_BorderColor);--_ui5-input_disabled_background: var(--sapField_Background);--_ui5_input_readonly_border: none;--_ui5_input_readonly_border_color: var(--sapField_ReadOnly_BorderColor);--_ui5_input_readonly_background: var(--sapField_ReadOnly_Background);--_ui5_input_custom_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .25rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5625rem .625rem);--_ui5_input_error_warning_custom_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .1875rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5rem .625rem);--_ui5_input_error_warning_custom_focused_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .25rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5625rem .625rem);--_ui5_input_information_custom_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .1875rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5rem .625rem);--_ui5_input_information_custom_focused_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .25rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5625rem .625rem);--_ui5_input_error_warning_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .1875rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5rem .625rem);--_ui5_input_error_warning_focused_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .25rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5625rem .625rem);--_ui5_input_information_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .1875rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5rem .625rem);--_ui5_input_information_focused_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .25rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5625rem .625rem);--_ui5_input_disabled_opacity: var(--sapContent_DisabledOpacity);--_ui5_input_icon_min_width: var(--_ui5-compact-size, var(--_ui5_input_compact_min_width))  var(--_ui5-cozy-size, 2.25rem);--_ui5_input_compact_min_width: 2rem;--_ui5_input_transition: none;--_ui5-input-value-state-icon-display: none;--_ui5_input_focused_value_state_error_background: var(--sapField_Hover_Background);--_ui5_input_focused_value_state_warning_background: var(--sapField_Hover_Background);--_ui5_input_focused_value_state_success_background: var(--sapField_Hover_Background);--_ui5_input_focused_value_state_information_background: var(--sapField_Hover_Background);--_ui5_input_value_state_error_border_color: var(--sapField_InvalidColor);--_ui5_input_focused_value_state_error_border_color: var(--sapField_InvalidColor);--_ui5_input_focused_value_state_error_focus_outline_color: var(--sapField_InvalidColor);--_ui5_input_focused_value_state_warning_focus_outline_color: var(--sapField_WarningColor);--_ui5_input_focused_value_state_success_focus_outline_color: var(--sapField_SuccessColor);--_ui5_input_value_state_warning_border_color: var(--sapField_WarningColor);--_ui5_input_focused_value_state_warning_border_color: var(--sapField_WarningColor);--_ui5_input_value_state_success_border_color: var(--sapField_SuccessColor);--_ui5_input_focused_value_state_success_border_color: var(--sapField_SuccessColor);--_ui5_input_value_state_success_border_width: 1px;--_ui5_input_value_state_information_border_color: var(--sapField_InformationColor);--_ui5_input_focused_value_state_information_border_color: var(--sapField_InformationColor);--_ui5_input_focus_offset: 0;--_ui5_input_readonly_focus_offset: .125rem;--ui5_input_focus_pseudo_element_content: "";--_ui5_input_value_state_error_warning_placeholder_font_weight: normal;--_ui5_input_focus_outline_color: var(--sapContent_FocusColor);--_ui5-input_error_placeholder_color: var(--sapField_PlaceholderTextColor);--_ui5_input_icon_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_input_icon_wrapper_height: calc(100% - 1px) ;--_ui5_input_icon_wrapper_state_height: calc(100% - 2px) ;--_ui5_input_icon_wrapper_success_state_height: calc(100% - var(--_ui5_input_value_state_success_border_width));--_ui5-input-icons-count: 0;--_ui5_input_tokenizer_min_width: 3.5rem;--_ui5_input_icon_padding: var(--_ui5-compact-size, .3125rem .5rem .25rem .5rem)  var(--_ui5-cozy-size, .625rem .625rem .5625rem .625rem);--_ui5_input_icon_color: var(--sapField_TextColor);--_ui5_input_icon_pressed_color: var(--sapButton_Active_TextColor);--_ui5_input_icon_pressed_bg: transparent;--_ui5_input_icon_hover_bg: transparent;--_ui5_input_icon_border_radius: var(--sapField_BorderCornerRadius);--_ui5_input_icon_box_shadow: var(--sapField_Hover_Shadow);--_ui5_input_icon_border: none;--_ui5_input_error_icon_box_shadow: var(--sapContent_Negative_Shadow);--_ui5_input_warning_icon_box_shadow: var(--sapContent_Critical_Shadow);--_ui5_input_information_icon_box_shadow: var(--sapContent_Informative_Shadow);--_ui5_input_success_icon_box_shadow: var(--sapContent_Positive_Shadow);--_ui5_input_icon_error_pressed_color: var(--sapButton_Reject_Selected_TextColor);--_ui5_input_icon_warning_pressed_color: var(--sapButton_Attention_Selected_TextColor);--_ui5_input_icon_information_pressed_color: var(--sapButton_Selected_TextColor);--_ui5_input_icon_success_pressed_color: var(--sapButton_Accept_Selected_TextColor);--_ui5_link_text_decoration: var(--sapLink_TextDecoration);--_ui5_link_hover_text_decoration: var(--sapLink_Hover_TextDecoration);--_ui5_link_focused_hover_text_decoration: none;--_ui5_link_focused_hover_text_color: var(--sapContent_ContrastTextColor);--_ui5_link_active_text_decoration: var(--sapLink_Active_TextDecoration);--_ui5_link_outline: none;--_ui5_link_focus_border-radius: .125rem;--_ui5_link_outline_offset: -.0625rem;--_ui5_link_focus_background_color: var(--sapContent_FocusColor);--_ui5_link_focus_color: var(--sapContent_ContrastTextColor);--_ui5_link_focus_text_decoration: underline;--_ui5_link_subtle_text_decoration: underline;--_ui5_link_subtle_text_decoration_hover: none;--_ui5_link_large_interactive_area_height: 1.5rem;--ui5_list_footer_text_color: var(--sapList_FooterTextColor);--ui5-listitem-background-color: var(--sapList_Background);--ui5-listitem-border-bottom: var(--sapList_BorderWidth) solid var(--sapList_BorderColor);--ui5-listitem-selected-border-bottom: 1px solid var(--sapList_SelectionBorderColor);--ui5-listitem-focused-selected-border-bottom: 1px solid var(--sapList_SelectionBorderColor);--_ui5-listitembase_disabled_opacity: .5;--_ui5_product_switch_item_border: none;--_ui5_menu_popover_border_radius: var(--sapPopover_BorderCornerRadius);--_ui5_menu_item_padding: var(--_ui5-compact-size, 0 .75rem 0 .5rem)  var(--_ui5-cozy-size, 0 1rem 0 .75rem);--_ui5_menu_item_submenu_icon_right: var(--_ui5-compact-size, .75rem)  var(--_ui5-cozy-size, 1rem);--_ui5_monthpicker_item_margin: .0625rem;--_ui5_monthpicker_item_border: .0625rem solid var(--sapButton_Lite_BorderColor);--_ui5_monthpicker_item_border_radius: .5rem;--_ui5_monthpicker_item_hover_border: .0625rem solid var(--sapButton_Lite_Hover_BorderColor);--_ui5_monthpicker_item_active_border: .0625rem solid var(--sapButton_Lite_Active_BorderColor);--_ui5_monthpicker_item_selected_border: .0625rem solid var(--sapButton_Selected_BorderColor);--_ui5_monthpicker_item_selected_hover_border: .0625rem solid var(--sapButton_Selected_Hover_BorderColor);--_ui5_message_strip_padding: .4375rem 2.5rem .4375rem 2.5rem;--_ui5_message_strip_padding_block_no_icon: .4375rem .4375rem;--_ui5_message_strip_padding_inline_no_icon: 1rem 2.5rem;--_ui5_message_strip_border_width: var(--sapMessage_BorderWidth);--_ui5_message_strip_icon_top: .4375rem;--_ui5_message_strip_close_button_top: .125rem;--_ui5_message_strip_close_button_right: .1875rem;--_ui5_message_strip_close_button_color_set_1_background: var(--sapMessage_Button_Hover_Background);--_ui5_message_strip_close_button_color_set_2_background: var(--sapMessage_Button_Hover_Background);--_ui5_message_strip_close_button_color_set_1_color: var(--sapContent_ContrastIconColor);--_ui5_message_strip_scheme_1_set_2_background: var(--sapIndicationColor_1b);--_ui5_message_strip_scheme_1_set_2_border_color: var(--sapIndicationColor_1b_BorderColor);--_ui5_message_strip_scheme_2_set_2_background: var(--sapIndicationColor_2b);--_ui5_message_strip_scheme_2_set_2_border_color: var(--sapIndicationColor_2b_BorderColor);--_ui5_message_strip_scheme_3_set_2_background: var(--sapIndicationColor_3b);--_ui5_message_strip_scheme_3_set_2_border_color: var(--sapIndicationColor_3b_BorderColor);--_ui5_message_strip_scheme_4_set_2_background: var(--sapIndicationColor_4b);--_ui5_message_strip_scheme_4_set_2_border_color: var(--sapIndicationColor_4b_BorderColor);--_ui5_message_strip_scheme_5_set_2_background: var(--sapIndicationColor_5b);--_ui5_message_strip_scheme_5_set_2_border_color: var(--sapIndicationColor_5b_BorderColor);--_ui5_message_strip_scheme_6_set_2_background: var(--sapIndicationColor_6b);--_ui5_message_strip_scheme_6_set_2_border_color: var(--sapIndicationColor_6b_BorderColor);--_ui5_message_strip_scheme_7_set_2_background: var(--sapIndicationColor_7b);--_ui5_message_strip_scheme_7_set_2_border_color: var(--sapIndicationColor_7b_BorderColor);--_ui5_message_strip_scheme_8_set_2_background: var(--sapIndicationColor_8b);--_ui5_message_strip_scheme_8_set_2_border_color: var(--sapIndicationColor_8b_BorderColor);--_ui5_message_strip_scheme_9_set_2_background: var(--sapIndicationColor_9b);--_ui5_message_strip_scheme_9_set_2_border_color: var(--sapIndicationColor_9b_BorderColor);--_ui5_message_strip_scheme_10_set_2_background: var(--sapIndicationColor_10b);--_ui5_message_strip_scheme_10_set_2_border_color: var(--sapIndicationColor_10b_BorderColor);--_ui5_panel_focus_border: var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);--_ui5_panel_header_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_panel_button_root_width: var(--_ui5-compact-size, 2.75rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_panel_button_root_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_panel_border_radius: var(--sapGroup_BorderCornerRadius);--_ui5_panel_border_radius_expanded: var(--sapElement_BorderCornerRadius) var(--sapElement_BorderCornerRadius) 0 0;--_ui5_panel_default_header_border: .0625rem solid var(--sapGroup_TitleBorderColor);--_ui5_panel_border_bottom: none;--_ui5_panel_icon_color: var(--sapButton_Lite_TextColor);--_ui5_panel_header_padding_right: .5rem;--_ui5_panel_header_button_wrapper_padding: var(--_ui5-compact-size, .1875rem .25rem)  var(--_ui5-cozy-size, .25rem);--_ui5_panel_focus_offset: 0px;--_ui5_panel_focus_bottom_offset: -1px;--_ui5_panel_content_padding: .625rem 1rem;--_ui5_panel_header_background_color: var(--sapGroup_TitleBackground);--_ui5_popover_background: var(--sapGroup_ContentBackground);--_ui5_popover_box_shadow: var(--sapContent_Shadow2);--_ui5_popover_no_arrow_box_shadow: var(--sapContent_Shadow1);--_ui5_popover_resize_handle_size: 1.5rem;--_ui5_popover_resize_handle_icon_size: 1rem;--_ui5_popover_resize_handle_offset: -.5rem;--_ui5_popover_keyboard_resize_handle_corner_radius_focused: 1.75rem;--_ui5_popover_focus_outline_offset: .0625rem;--_ui5_popup_content_padding_s: 1rem;--_ui5_popup_content_padding_m_l: 2rem;--_ui5_popup_content_padding_xl: 3rem;--_ui5_popup_header_footer_padding_s: 1rem;--_ui5_popup_header_footer_padding_m_l: 2rem;--_ui5_popup_header_footer_padding_xl: 3rem;--_ui5_popup_viewport_margin: 10px;--_ui5_popup_header_prop_header_text_alignment: flex-start;--_ui5_popup_border_radius: .5rem;--_ui5_popup_header_shadow: var(--sapContent_HeaderShadow);--_ui5_popup_header_border: none;--_ui5_popup_block_layer_background: var(--sapBlockLayer_Background);--_ui5_popup_block_layer_opacity: .2;--_ui5_progress_indicator_background_none: var(--sapProgress_Background);--_ui5_progress_indicator_background_error: var(--sapProgress_NegativeBackground);--_ui5_progress_indicator_background_warning: var(--sapProgress_CriticalBackground);--_ui5_progress_indicator_background_success: var(--sapProgress_PositiveBackground);--_ui5_progress_indicator_background_information: var(--sapProgress_InformationBackground);--_ui5_progress_indicator_value_state_none: var(--sapProgress_Value_Background);--_ui5_progress_indicator_value_state_error: var(--sapProgress_Value_NegativeBackground);--_ui5_progress_indicator_value_state_warning: var(--sapProgress_Value_CriticalBackground);--_ui5_progress_indicator_value_state_success: var(--sapProgress_Value_PositiveBackground);--_ui5_progress_indicator_value_state_information: var(--sapProgress_Value_InformationBackground);--_ui5_progress_indicator_border_color_error: var(--sapErrorBorderColor);--_ui5_progress_indicator_border_color_warning: var(--sapWarningBorderColor);--_ui5_progress_indicator_border_color_success: var(--sapSuccessBorderColor);--_ui5_progress_indicator_border_color_information: var(--sapInformationBorderColor);--_ui5_progress_indicator_color: var(--sapField_TextColor);--_ui5_progress_indicator_bar_color: var(--sapProgress_TextColor);--_ui5_progress_indicator_border: none;--_ui5_progress_indicator_bar_border_max: none;--_ui5_progress_indicator_icon_visibility: inline-block;--_ui5_progress_indicator_side_points_visibility: block;--_ui5_progress_indicator_padding_novalue: .3125rem;--_ui5_progress_indicator_host_height: unset;--_ui5_progress_indicator_root_border_radius: .25rem;--_ui5_progress_indicator_root_height: .375rem;--_ui5_progress_indicator_root_overflow: visible;--_ui5_progress_indicator_bar_height: .625rem;--_ui5_progress_indicator_bar_border_radius: .5rem;--_ui5_progress_indicator_remaining_bar_overflow: visible;--_ui5_progress_indicator_icon_size: var(--sapFontLargeSize);--_ui5_progress_indicator_value_margin: 0 0 .1875rem 0;--_ui5_progress_indicator_padding: 1.25rem 0 .75rem 0;--_ui5_progress_indicator_padding_end: 1.25rem;--_ui5_progress_indicator_host_box_sizing: border-box;--_ui5_progress_indicator_root_position: relative;--_ui5_progress_indicator_root_min_height: .375rem;--_ui5_progress_indicator_remaining_bar_border_radius: 0 .5rem .5rem 0;--_ui5_progress_indicator_remaining_bar_position: absolute;--_ui5_progress_indicator_remaining_bar_width: 100%;--_ui5_progress_indicator_icon_position: absolute;--_ui5_progress_indicator_icon_right_position: -1.25rem;--_ui5_progress_indicator_value_position: absolute;--_ui5_progress_indicator_value_top_position: -1.3125rem;--_ui5_progress_indicator_value_left_position: 0;--_ui5_progress_indicator_value_state_error_icon_color: var(--sapProgress_Value_NegativeTextColor);--_ui5_progress_indicator_value_state_warning_icon_color: var(--sapProgress_Value_CriticalTextColor);--_ui5_progress_indicator_value_state_success_icon_color: var(--sapProgress_Value_PositiveTextColor);--_ui5_progress_indicator_value_state_information_icon_color: var(--sapProgress_Value_InformationTextColor);--_ui5_rating_indicator_border_radius: .5rem;--_ui5_rating_indicator_outline_offset: -.125rem;--_ui5_rating_indicator_item_height: var(--_ui5-compact-size, 1em)  var(--_ui5-cozy-size, 1em);--_ui5_rating_indicator_item_width: var(--_ui5-compact-size, 1em)  var(--_ui5-cozy-size, 1em);--_ui5_rating_indicator_readonly_item_height: var(--_ui5-compact-size, .75em)  var(--_ui5-cozy-size, .75em);--_ui5_rating_indicator_readonly_item_width: var(--_ui5-compact-size, .75em)  var(--_ui5-cozy-size, .75em);--_ui5_rating_indicator_readonly_item_spacing: .1875rem .1875rem;--_ui5_rating_indicator_component_spacing: var(--_ui5-compact-size, .5rem 0px)  var(--_ui5-cozy-size, .5rem 0px);--_ui5_rating_indicator_component_padding: .25rem;--_ui5_rating_indicator_item_size_s: 1.375rem;--_ui5_rating_indicator_item_size_l: 2rem;--_ui5_segmented_btn_item_border_left: .0625rem;--_ui5_segmented_btn_item_border_right: .0625rem;--_ui5_segmented_btn_background_color: var(--sapButton_Lite_Background);--_ui5_segmented_btn_border_color: var(--sapButton_Lite_BorderColor);--_ui5_segmented_btn_hover_box_shadow: none;--_ui5_button_focused_border: .125rem solid var(--sapContent_FocusColor);--_ui5_button_focused_border_radius: .375rem;--_ui5_button_focused_inner_border_radius: .375rem;--_ui5_button_base_min_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_button_base_height: var(--_ui5-compact-size, var(--sapElement_Compact_Height))  var(--_ui5-cozy-size, var(--sapElement_Height));--_ui5_button_border_radius: var(--sapButton_BorderCornerRadius);--_ui5_button_base_padding: var(--_ui5-compact-size, .4375rem)  var(--_ui5-cozy-size, .5625rem);--_ui5_button_base_icon_margin: .375rem;--_ui5_button_text_shadow: none;--_ui5_button_pressed_focused_border_color: var(--sapContent_FocusColor);--_ui5_button_fontFamily: var(--sapButton_FontFamily);--_ui5_button_emphasized_focused_border_color: var(--sapContent_ContrastFocusColor);--_ui5_button_emphasized_focused_border_before: .125rem solid var(--sapContent_FocusColor);--_ui5_button_emphasized_focused_active_border_color: transparent;--_ui5_button_emphasized_border_width: .0625rem;--_ui5_radio_button_min_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_radio_button_hover_fill: var(--sapField_Selector_Hover_Background);--_ui5_radio_button_hover_fill_error: var(--sapField_Selector_Hover_InvalidBackground);--_ui5_radio_button_hover_fill_warning: var(--sapField_Selector_Hover_WarningBackground);--_ui5_radio_button_hover_fill_success: var(--sapField_Selector_Hover_SuccessBackground);--_ui5_radio_button_hover_fill_information: var(--sapField_Selector_Hover_InformationBackground);--_ui5_radio_button_border_width: var(--sapContent_FocusWidth);--_ui5_radio_button_checked_fill: var(--sapSelectedColor);--_ui5_radio_button_checked_error_fill: var(--sapField_InvalidColor);--_ui5_radio_button_checked_warning_fill: var(--sapField_WarningColor);--_ui5_radio_button_checked_success_fill: var(--sapField_SuccessColor);--_ui5_radio_button_checked_information_fill: var(--sapField_InformationColor);--_ui5_radio_button_warning_error_border_dash: 0;--_ui5_radio_button_outer_ring_color: var(--sapField_BorderColor);--_ui5_radio_button_outer_ring_width: var(--sapField_BorderWidth);--_ui5_radio_button_outer_ring_bg: var(--sapField_Background);--_ui5_radio_button_outer_ring_hover_color: var(--sapField_Hover_BorderColor);--_ui5_radio_button_outer_ring_active_color: var(--sapField_Hover_BorderColor);--_ui5_radio_button_outer_ring_checked_hover_color: var(--sapField_Hover_BorderColor);--_ui5_radio_button_outer_ring_padding: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .6875rem);--_ui5_radio_button_outer_ring_padding_with_label: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .6875rem);--_ui5_radio_button_border_radius: .5rem;--_ui5_radio_button_border: none;--_ui5_radio_button_focus_outline: block;--_ui5_radio_button_focus_dist: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .375rem);--_ui5_radio_button_color: var(--sapField_BorderColor);--_ui5_radio_button_label_offset: 1px;--_ui5_radio_button_label_color: var(--sapField_TextColor);--_ui5_radio_button_inner_ring_radius: 27.5%;--_ui5_radio_button_read_only_border_type: 4, 2;--_ui5_radio_button_inner_ring_color: var(--sapContent_Selected_ForegroundColor);--_ui5_radio_button_information_border_width: var(--sapField_InformationBorderWidth);--_ui5_radio_button_read_only_border_width: var(--sapElement_BorderWidth);--_ui5_radio_button_read_only_inner_ring_color: var(--sapField_TextColor);--_ui5_switch_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_switch_width: var(--_ui5-compact-size, 2.75rem)  var(--_ui5-cozy-size, 2.5rem);--_ui5_switch_min_width: var(--_ui5-compact-size, none)  var(--_ui5-cozy-size, none);--_ui5_switch_with_label_width: var(--_ui5-compact-size, 2.75rem)  var(--_ui5-cozy-size, 2.875rem);--_ui5_switch_focus_outline: none;--_ui5_switch_root_outline_top: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .5rem);--_ui5_switch_root_outline_bottom: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .5rem);--_ui5_switch_root_outline_left: -.125rem;--_ui5_switch_root_outline_right: -.125rem;--_ui5_switch_foucs_border_size: 1px;--_ui5-switch-root-border-radius: 0;--_ui5-switch-root-box-shadow: none;--_ui5_switch_root_after_outline: .125rem solid var(--sapContent_FocusColor);--_ui5_switch_disabled_opacity: var(--sapContent_DisabledOpacity);--_ui5_switch_transform: var(--_ui5-compact-size, translateX(100%) translateX(-1.375rem))  var(--_ui5-cozy-size, translateX(100%) translateX(-1.625rem));--_ui5_switch_transform_with_label: var(--_ui5-compact-size, translateX(100%) translateX(-1.875rem))  var(--_ui5-cozy-size, translateX(100%) translateX(-1.875rem));--_ui5_switch_rtl_transform: var(--_ui5-compact-size, translateX(1.375rem) translateX(-100%))  var(--_ui5-cozy-size, translateX(-100%) translateX(1.625rem));--_ui5_switch_rtl_transform_with_label: var(--_ui5-compact-size, translateX(1.875rem) translateX(-100%))  var(--_ui5-cozy-size, translateX(-100%) translateX(1.875rem));--_ui5_switch_track_with_label_width: var(--_ui5-compact-size, 2.75rem)  var(--_ui5-cozy-size, 2.875rem);--_ui5_switch_track_with_label_height: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.5rem);--_ui5_switch_track_width: var(--_ui5-compact-size, 2.75rem)  var(--_ui5-cozy-size, 2.5rem);--_ui5_switch_track_height: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.5rem);--_ui5_switch_track_border_radius: .75rem;--_ui5-switch-track-border: 1px solid;--_ui5_switch_track_active_background_color: var(--sapButton_Track_Selected_Background);--_ui5_switch_track_inactive_background_color: var(--sapButton_Track_Background);--_ui5_switch_track_hover_active_background_color: var(--sapButton_Track_Selected_Hover_Background);--_ui5_switch_track_hover_inactive_background_color: var(--sapButton_Track_Hover_Background);--_ui5_switch_track_active_border_color: var(--sapButton_Track_Selected_BorderColor);--_ui5_switch_track_inactive_border_color: var(--sapButton_Track_BorderColor);--_ui5_switch_track_hover_active_border_color: var(--sapButton_Track_Selected_Hover_BorderColor);--_ui5_switch_track_hover_inactive_border_color: var(--sapButton_Track_Hover_BorderColor);--_ui5_switch_track_semantic_accept_background_color: var(--sapButton_Track_Positive_Background);--_ui5_switch_track_semantic_reject_background_color: var(--sapButton_Track_Negative_Background);--_ui5_switch_track_semantic_hover_accept_background_color: var(--sapButton_Track_Positive_Hover_Background);--_ui5_switch_track_semantic_hover_reject_background_color: var(--sapButton_Track_Negative_Hover_Background);--_ui5_switch_track_semantic_accept_border_color: var(--sapButton_Track_Positive_BorderColor);--_ui5_switch_track_semantic_reject_border_color: var(--sapButton_Track_Negative_BorderColor);--_ui5_switch_track_semantic_hover_accept_border_color: var(--sapButton_Track_Positive_Hover_BorderColor);--_ui5_switch_track_semantic_hover_reject_border_color: var(--sapButton_Track_Negative_Hover_BorderColor);--_ui5_switch_track_transition: none;--_ui5_switch_track_icon_display: inline-block;--_ui5_switch_handle_width: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.5rem);--_ui5_switch_handle_height: var(--_ui5-compact-size, 1rem)  var(--_ui5-cozy-size, 1.25rem);--_ui5_switch_handle_with_label_width: var(--_ui5-compact-size, 1.75rem)  var(--_ui5-cozy-size, 1.75rem);--_ui5_switch_handle_with_label_height: var(--_ui5-compact-size, 1rem)  var(--_ui5-cozy-size, 1.25rem);--_ui5_switch_handle_border: var(--_ui5_switch_handle_border_width) solid var(--sapButton_Handle_BorderColor);--_ui5_switch_handle_border_width: .125rem;--_ui5_switch_handle_border_radius: 1rem;--_ui5_switch_handle_active_background_color: var(--sapButton_Handle_Selected_Background);--_ui5_switch_handle_inactive_background_color: var(--sapButton_Handle_Background);--_ui5_switch_handle_hover_active_background_color: var(--sapButton_Handle_Selected_Hover_Background);--_ui5_switch_handle_hover_inactive_background_color: var(--sapButton_Handle_Hover_Background);--_ui5_switch_handle_active_border_color: var(--sapButton_Handle_Selected_BorderColor);--_ui5_switch_handle_inactive_border_color: var(--sapButton_Handle_BorderColor);--_ui5_switch_handle_hover_active_border_color: var(--sapButton_Handle_Selected_BorderColor);--_ui5_switch_handle_hover_inactive_border_color: var(--sapButton_Handle_BorderColor);--_ui5_switch_handle_semantic_accept_background_color: var(--sapButton_Handle_Positive_Background);--_ui5_switch_handle_semantic_reject_background_color: var(--sapButton_Handle_Negative_Background);--_ui5_switch_handle_semantic_hover_accept_background_color: var(--sapButton_Handle_Positive_Hover_Background);--_ui5_switch_handle_semantic_hover_reject_background_color: var(--sapButton_Handle_Negative_Hover_Background);--_ui5_switch_handle_semantic_accept_border_color: var(--sapButton_Handle_Positive_BorderColor);--_ui5_switch_handle_semantic_reject_border_color: var(--sapButton_Handle_Negative_BorderColor);--_ui5_switch_handle_semantic_hover_accept_border_color: var(--sapButton_Handle_Positive_BorderColor);--_ui5_switch_handle_semantic_hover_reject_border_color: var(--sapButton_Handle_Negative_BorderColor);--_ui5_switch_handle_on_hover_box_shadow: 0 0 0 .125rem var(--sapButton_Handle_Selected_Hover_BorderColor);--_ui5_switch_handle_off_hover_box_shadow: 0 0 0 .125rem var(--sapButton_Handle_Hover_BorderColor);--_ui5_switch_handle_semantic_on_hover_box_shadow: 0 0 0 .125rem var(--sapButton_Handle_Positive_Hover_BorderColor);--_ui5_switch_handle_semantic_off_hover_box_shadow: 0 0 0 .125rem var(--sapButton_Handle_Negative_Hover_BorderColor);--_ui5_switch_handle_left: .0625rem;--_ui5-switch-slider-texts-display: inline;--_ui5_switch_text_font_family: var(--sapContent_IconFontFamily);--_ui5_switch_text_font_size: var(--_ui5-compact-size, var(--sapFontSize))  var(--_ui5-cozy-size, var(--sapFontLargeSize));--_ui5_switch_text_with_label_font_family: "72-Condensed-Bold", "72", "72full", Arial, Helvetica, sans-serif;--_ui5_switch_text_with_label_font_size: var(--sapFontSmallSize);--_ui5_switch_text_with_label_width: 1.75rem;--_ui5_switch_text_width: var(--_ui5-compact-size, 1rem)  var(--_ui5-cozy-size, 1.25rem);--_ui5_switch_text_inactive_left: .1875rem;--_ui5_switch_text_inactive_left_alternate: .0625rem;--_ui5_switch_text_inactive_right: auto;--_ui5_switch_text_inactive_right_alternate: 0;--_ui5_switch_text_active_left: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .1875rem);--_ui5_switch_text_active_left_alternate: .0625rem;--_ui5_switch_text_active_color: var(--sapButton_Handle_Selected_TextColor);--_ui5_switch_text_inactive_color: var(--sapButton_Handle_TextColor);--_ui5_switch_text_semantic_accept_color: var(--sapButton_Handle_Positive_TextColor);--_ui5_switch_text_semantic_reject_color: var(--sapButton_Handle_Negative_TextColor);--_ui5_switch_text_overflow: hidden;--_ui5_switch_text_z_index: 1;--_ui5_switch_text_hidden: hidden;--_ui5_switch_text_min_width: none;--_ui5_switch_icon_width: 1rem;--_ui5_switch_icon_height: 1rem;--_ui5_switch_readonly_track_border_style: dashed;--_ui5_switch_readonly_handle_border_style: solid;--_ui5_switch_root_after_boreder_radius: 1rem;--_ui5_select_hover_icon_left_border: none;--_ui5_select_label_color: var(--sapField_TextColor);--_ui5_select_icon_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_select_icon_wrapper_height: 100%;--_ui5_select_bottom_border_gradient: linear-gradient(var(--sapField_BorderColor), var(--sapField_BorderColor)) bottom / 100% var(--sapField_BorderWidth) no-repeat;--_ui5_select_icon_wrapper_state_height: 100%;--_ui5_split_button_focused_border: .125rem solid var(--sapContent_FocusColor);--_ui5_split_button_focused_border_radius: .375rem;--_ui5_split_button_middle_separator_left: -.0625rem;--_ui5_split_button_middle_separator_hover_display: none;--_ui5_split_button_text_button_right_border_width: .0625rem;--_ui5_split_button_transparent_hover_background: var(--sapButton_Lite_Hover_Background);--_ui5_split_button_host_transparent_hover_background: transparent;--_ui5_split_button_transparent_hover_color: var(--sapButton_TextColor);--_ui5_split_button_transparent_disabled_background: transparent;--_ui5_split_button_inner_focused_border_radius_inner: .375rem;--_ui5_split_button_emphasized_separator_color: transparent;--_ui5_split_button_positive_separator_color: transparent;--_ui5_split_button_negative_separator_color: transparent;--_ui5_split_button_attention_separator_color: transparent;--_ui5_split_button_attention_separator_color_default: var(--sapButton_Attention_TextColor);--_ui5_split_button_host_default_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_BorderColor);--_ui5_split_button_host_attention_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_Attention_BorderColor);--_ui5_split_button_host_emphasized_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_Emphasized_BorderColor);--_ui5_split_button_host_positive_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_Accept_BorderColor);--_ui5_split_button_host_negative_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_Reject_BorderColor);--_ui5_split_button_host_transparent_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_Lite_BorderColor);--_ui5_split_button_host_transparent_hover_box_shadow: inset 0 0 0 var(--sapButton_BorderWidth) var(--sapButton_BorderColor);--_ui5_split_text_button_border_color: transparent;--_ui5_split_text_button_background_color: transparent;--_ui5_split_text_button_emphasized_border: var(--sapButton_BorderWidth) solid var(--sapButton_Emphasized_BorderColor);--_ui5_split_text_button_emphasized_border_width: .0625rem;--_ui5_split_text_button_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);--_ui5_split_text_button_positive_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Accept_BorderColor);--_ui5_split_text_button_negative_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Reject_BorderColor);--_ui5_split_text_button_attention_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Attention_BorderColor);--_ui5_split_text_button_transparent_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);--_ui5_split_arrow_button_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);--_ui5_split_arrow_button_emphasized_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Emphasized_BorderColor);--_ui5_split_arrow_button_positive_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Accept_BorderColor);--_ui5_split_arrow_button_negative_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Reject_BorderColor);--_ui5_split_arrow_button_attention_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_Attention_BorderColor);--_ui5_split_arrow_button_transparent_hover_border: var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);--_ui5_split_text_button_hover_border_right: var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);--_ui5_split_text_button_positive_hover_border_right: var(--sapButton_BorderWidth) solid var(--sapButton_Accept_BorderColor);--_ui5_split_text_button_negative_hover_border_right: var(--sapButton_BorderWidth) solid var(--sapButton_Reject_BorderColor);--_ui5_split_text_button_attention_hover_border_right: var(--sapButton_BorderWidth) solid var(--sapButton_Attention_BorderColor);--_ui5_split_text_button_transparent_hover_border_right: var(--sapButton_BorderWidth) solid var(--sapButton_BorderColor);--_ui5_split_button_middle_separator_hover_display_emphasized: none;--_ui5_tc_header_height: var(--_ui5-compact-size, var(--_ui5_tc_item_height))  var(--_ui5-cozy-size, var(--_ui5_tc_item_height));--_ui5_tc_header_height_text_only: var(--_ui5_tc_item_text_only_height);--_ui5_tc_header_height_text_with_additional_text: var(--_ui5_tc_item_text_only_with_additional_text_height);--_ui5_tc_header_box_shadow: var(--sapContent_HeaderShadow);--_ui5_tc_header_border_bottom: .0625rem solid var(--sapObjectHeader_Background);--_ui5_tc_header_background: var(--sapObjectHeader_Background);--_ui5_tc_header_background_translucent: var(--sapObjectHeader_Background);--_ui5_tc_content_background: var(--sapBackgroundColor);--_ui5_tc_content_background_translucent: var(--sapGroup_ContentBackground);--_ui5_tc_headeritem_padding: 1rem;--_ui5_tc_headerItem_color: var(--sapTab_TextColor);--_ui5_tc_headerItem_additional_text_color: var(--sapContent_LabelColor);--_ui5_tc_headerItem_text_hover_color: var(--sapTab_Selected_TextColor);--_ui5_tc_headerItem_text_selected_color: var(--sapTab_Selected_TextColor);--_ui5_tc_headerItem_text_selected_hover_color: var(--sapSelectedColor);--_ui5_tc_headeritem_text_font_weight: normal;--_ui5_tc_headerItem_additional_text_font_weight: normal;--_ui5_tc_headerItem_neutral_border_color: var(--sapTab_Neutral_ForegroundColor);--_ui5_tc_headerItem_transition: none;--_ui5_tc_headerItemContent_border_radius: .125rem .125rem 0 0;--_ui5_tc_headerItemContent_border_bg: transparent;--_ui5_tc_headerItem_neutral_border_bg: transparent;--_ui5_tc_headerItem_positive_border_bg: transparent;--_ui5_tc_headerItem_negative_border_bg: transparent;--_ui5_tc_headerItem_critical_border_bg: transparent;--_ui5_tc_headerItemContent_border_height: 0;--_ui5_tc_headerItem_focus_border: .125rem solid var(--sapContent_FocusColor);--_ui5_tc_headerItem_text_focus_border_offset_left: 0px;--_ui5_tc_headerItem_text_focus_border_offset_right: 0px;--_ui5_tc_headerItem_text_focus_border_offset_top: 0px;--_ui5_tc_headerItem_text_focus_border_offset_bottom: 0px;--_ui5_tc_headerItem_mixed_mode_focus_border_offset_left: .75rem;--_ui5_tc_headerItem_mixed_mode_focus_border_offset_right: .625rem;--_ui5_tc_headerItem_mixed_mode_focus_border_offset_top: .75rem;--_ui5_tc_headerItem_mixed_mode_focus_border_offset_bottom: .75rem;--_ui5_tc_headerItemContent_default_focus_border: none;--_ui5_tc_headerItemContent_focus_border_radius: 0;--_ui5_tc_headerItemSemanticIcon_display: none;--_ui5_tc_headerItemSemanticIcon_size: .75rem;--_ui5_tc_headerItem_focus_border_radius: .375rem;--_ui5_tc_mixedMode_itemText_color: var(--sapTextColor);--_ui5_tc_mixedMode_itemText_font_family: var(--sapFontFamily);--_ui5_tc_mixedMode_itemText_font_size: var(--sapFontSmallSize);--_ui5_tc_mixedMode_itemText_font_weight: normal;--_ui5_tc_headerItem_expand_button_margin_inline_start: 0rem;--_ui5_tc_headerItem_single_click_expand_button_margin_inline_start: .25rem;--_ui5_tc_headerItem_expand_button_border_radius: .25rem;--_ui5_tc_headerItem_expand_button_separator_display: inline-block;--_ui5_tc_overflowItem_positive_color: var(--sapPositiveColor);--_ui5_tc_overflowItem_negative_color: var(--sapNegativeColor);--_ui5_tc_overflowItem_critical_color: var(--sapCriticalColor);--_ui5_tc_overflowItem_focus_offset: .125rem;--_ui5_tc_overflowItem_indent: .5rem;--_ui5_tc_overflowItem_extra_indent: 0rem;--_ui5_tc_headerItemIcon_border: .125rem solid var(--sapTab_ForegroundColor);--_ui5_tc_headerItemIcon_semantic_selected_color: var(--sapGroup_ContentBackground);--_ui5_tc_overflowItem_default_color: var(--sapTab_TextColor);--_ui5_tc_overflowItem_current_color: CurrentColor;--_ui5_tc_content_border_bottom: .0625rem solid var(--sapObjectHeader_BorderColor);--_ui5_tc_headerItem_focus_border_offset: -5px;--_ui5_tc_headerItemIcon_focus_border_radius: 50%;--_ui5_tc_overflow_text_color: var(--sapTextColor);--_ui5_text_max_lines: initial;--_ui5_textarea_state_border_width: .125rem;--_ui5_textarea_information_border_width: .125rem;--_ui5_textarea_placeholder_font_style: italic;--_ui5_textarea_value_state_error_warning_placeholder_font_weight: normal;--_ui5_textarea_error_placeholder_font_style: italic;--_ui5_textarea_error_placeholder_color: var(--sapField_PlaceholderTextColor);--_ui5_textarea_error_hover_background_color: var(--sapField_Hover_Background);--_ui5_textarea_hover_border: none;--_ui5_textarea_error_warning_border_style: none;--_ui5_textarea_disabled_opacity: .4;--_ui5_textarea_line_height: 1.5;--_ui5_textarea_focus_pseudo_element_content: "";--_ui5_textarea_focused_value_state_error_background: var(--sapField_Hover_Background);--_ui5_textarea_focused_value_state_warning_background: var(--sapField_Hover_Background);--_ui5_textarea_focused_value_state_success_background: var(--sapField_Hover_Background);--_ui5_textarea_focused_value_state_information_background: var(--sapField_Hover_Background);--_ui5_textarea_focused_value_state_error_focus_outline_color: var(--sapField_InvalidColor);--_ui5_textarea_focused_value_state_warning_focus_outline_color: var(--sapField_WarningColor);--_ui5_textarea_focused_value_state_success_focus_outline_color: var(--sapField_SuccessColor);--_ui5_textarea_focus_offset: 0;--_ui5_textarea_readonly_focus_offset: 1px;--_ui5_textarea_value_state_focus_offset: 1px;--_ui5_textarea_focus_outline_color: var(--sapField_Active_BorderColor);--_ui5_textarea_min_height: var(--_ui5-compact-size, 1.625rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_textarea_wrapper_padding: .0625rem;--_ui5_textarea_success_wrapper_padding: .0625rem;--_ui5_textarea_warning_error_wrapper_padding: .0625rem .0625rem .125rem .0625rem;--_ui5_textarea_information_wrapper_padding: .0625rem .0625rem .125rem .0625rem;--_ui5_textarea_inner_width: calc(100% - (2 * var(--_ui5_textarea_wrapper_padding)));--_ui5_textarea_padding_right_and_left: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .625rem);--_ui5_textarea_padding_right_and_left_error_warning: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .625rem);--_ui5_textarea_padding_right_and_left_information: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .625rem);--_ui5_textarea_padding_right_and_left_readonly: var(--_ui5-compact-size, .4375rem)  var(--_ui5-cozy-size, .5625rem);--_ui5_textarea_padding_top: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .5rem);--_ui5_textarea_padding_bottom: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .4375rem);--_ui5_textarea_padding_top_readonly: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .4375rem);--_ui5_textarea_padding_bottom_readonly: var(--_ui5-compact-size, .0625rem)  var(--_ui5-cozy-size, .375rem);--_ui5_textarea_padding_top_error_warning: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .5rem);--_ui5_textarea_padding_bottom_error_warning: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .4375rem);--_ui5_textarea_padding_top_information: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .5rem);--_ui5_textarea_padding_bottom_information: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .4375rem);--_ui5_textarea_margin: var(--_ui5-compact-size, .1875rem 0)  var(--_ui5-cozy-size, .25rem 0);--_ui5_textarea_readonly_border_style: dashed;--_ui5_textarea_focus_border_radius: .25rem;--_ui5-time_picker_border_radius: .25rem;--_ui5_toast_vertical_offset: 3rem;--_ui5_toast_horizontal_offset: 2rem;--_ui5_toast_background: var(--sapIndicationColor_9_Background);--_ui5_toast_shadow: var(--sapContent_Lite_Shadow);--_ui5_toast_offset_width: -.1875rem;--_ui5_toggle_button_emphasized_text_shadow: none;--_ui5_yearpicker_item_margin: .0625rem;--_ui5_yearpicker_item_border: .0625rem solid var(--sapButton_Lite_BorderColor);--_ui5_yearpicker_item_border_radius: .5rem;--_ui5_yearpicker_item_hover_border: .0625rem solid var(--sapButton_Lite_Hover_BorderColor);--_ui5_yearpicker_item_selected_border: .0625rem solid var(--sapButton_Selected_BorderColor);--_ui5_yearpicker_item_selected_hover_border: .0625rem solid var(--sapButton_Selected_Hover_BorderColor);--_ui5_calendar_header_arrow_button_border: none;--_ui5_calendar_header_arrow_button_border_radius: .5rem;--_ui5_calendar_header_middle_button_width: 6.25rem;--_ui5_calendar_header_middle_button_flex: 1 1 auto;--_ui5_calendar_header_middle_button_focus_border_radius: .5rem;--_ui5_calendar_header_middle_button_focus_border: none;--_ui5_calendar_header_middle_button_focus_after_display: block;--_ui5_calendar_header_middle_button_focus_after_width: calc(100% - .375rem) ;--_ui5_calendar_header_middle_button_focus_after_height: calc(100% - .375rem) ;--_ui5_calendar_header_middle_button_focus_after_top_offset: .125rem;--_ui5_calendar_header_middle_button_focus_after_left_offset: .125rem;--_ui5_calendar_header_arrow_button_box_shadow: none;--_ui5_calendar_header_middle_button_focus_background: transparent;--_ui5_calendar_header_middle_button_focus_outline: .125rem solid var(--sapContent_FocusColor);--_ui5_calendar_header_middle_button_focus_active_outline: .0625rem solid var(--sapContent_FocusColor);--_ui5_calendar_header_middle_button_focus_active_background: transparent;--_ui5_calendar_header_middle_button_focus_after_border: none;--_ui5_calendar_header_midcontainer_gap: var(--_ui5-compact-size, 0)  var(--_ui5-cozy-size, .5rem);--_ui5_calendar_header_arrow_button_flex_shrink: var(--_ui5-compact-size, 1)  var(--_ui5-cozy-size, 0);--_ui5_token_background: var(--sapButton_TokenBackground);--_ui5_token_readonly_background: var(--sapButton_TokenBackground);--_ui5_token_readonly_color: var(--sapContent_LabelColor);--_ui5_token_border_radius: .375rem;--_ui5_token_focus_outline_width: .0625rem;--_ui5_token_outline_offset: var(--_ui5-compact-size, -.125rem)  var(--_ui5-cozy-size, .125rem);--_ui5_token_text_color: var(--sapTextColor);--_ui5_token_right_margin: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_token_left_padding: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_token_readonly_padding: var(--_ui5-compact-size, .125rem .25rem)  var(--_ui5-cozy-size, .25rem .3125rem);--_ui5_token_selected_focus_outline: none;--_ui5_token_focus_outline: none;--_ui5_token_focused_selected_border: 1px solid var(--sapButton_Selected_BorderColor);--ui5_token_focus_pseudo_element_content: "";--_ui5_token_focus_offset: var(--_ui5-compact-size, -.125rem)  var(--_ui5-cozy-size, -.25rem);--_ui5_token_selected_text_font_family: var(--sapFontSemiboldDuplexFamily);--_ui5_token_selected_internal_border_bottom: .125rem solid var(--sapButton_Selected_BorderColor);--_ui5_token_selected_internal_border_bottom_radius: .1875rem;--_ui5_token_icon_padding: var(--_ui5-compact-size, .375rem .375rem)  var(--_ui5-cozy-size, .25rem .5rem);--_ui5_token_focus_outline_border_radius: .5rem;--_ui5_tokenizer_padding: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_tokenizer_gap: var(--_ui5-compact-size, .375em .25rem)  var(--_ui5-cozy-size, .625rem .25rem);--_ui5_tokenizer_n_more_text_color: var(--sapLinkColor);--_ui5_tokenizer-popover_offset: var(--_ui5-compact-size, .1875rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_slider_inner_min_width: 4rem;--_ui5_slider_progress_border_width: .0625rem;--_ui5_slider_disabled_opacity: .4;--_ui5_slider_active_progress_left: -.0625rem;--_ui5_slider_handle_height: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.5rem);--_ui5_slider_handle_width: var(--_ui5-compact-size, 1.5rem)  var(--_ui5-cozy-size, 2rem);--_ui5_slider_handle_focus_border: .125rem solid var(--sapContent_FocusColor);--ui5_slider_handle_outline: none;--ui5_slider_handle_outline_offset: .0625rem;--_ui5_slider_handle_background: var(--sapSlider_HandleBackground);--_ui5_slider_handle_border: .0625rem solid var(--sapSlider_HandleBorderColor);--_ui5_slider_handle_border_radius: .5rem;--_ui5_slider_handle_hover_background: var(--sapSlider_Hover_HandleBackground);--_ui5_slider_handle_hover_border: .0625rem solid var(--sapSlider_Hover_HandleBorderColor);--_ui5_slider_handle_background_focus: var(--sapSlider_Active_RangeHandleBackground);--_ui5_slider_handle_active_border: .125rem solid var(--sapSlider_Active_HandleBorderColor);--_ui5_slider_handle_icon_display: inline-block;--_ui5_slider_handle_icon_size: .875rem;--_ui5_slider_handle_box_sizing: border-box;--_ui5_slider_scale_background: var(--sapSlider_Background);--_ui5_slider_scale_progress_background: var(--sapSlider_Selected_Background);--_ui5_slider_scale_progress_border: none;--_ui5_slider_scale_dots_distance: var(--_ui5-compact-size, -.75rem)  var(--_ui5-cozy-size, -1rem);--_ui5_slider_scale_dots_display: inline-block;--_ui5_slider_scale_tickmark_height: .5rem;--_ui5_slider_scale_root_box_sizing: border-box;--_ui5_slider_scale_progress_top: 0;--_ui5_slider_scale_progress_height: 100%;--_ui5_range_slider_progress_focus_display: block;--_ui5_range_slider_progress_focus_top: calc(-1 * ((var(--_ui5_slider_handle_height) / 2) + .1875rem) + var(--_ui5_slider_progress_border_width) + .0625rem - .125rem - .0625rem);--_ui5_range_slider_progress_focus_left: calc(-1 * ((var(--_ui5_slider_handle_width) / 2) + .1875rem + var(--_ui5_slider_progress_border_width)) - .125rem);--_ui5_range_slider_progress_focus_right: calc(-1 * ((var(--_ui5_slider_handle_width) / 2) + .1875rem + var(--_ui5_slider_progress_border_width)) - .125rem - .0625rem);--_ui5_range_slider_progress_focus_height: calc(var(--_ui5_slider_handle_height) + .375rem + .25rem + .0625rem);--_ui5_range_slider_progress_focus_padding: 0 1rem 0 1rem;--_ui5_range_slider_progress_focus_border: var(--sapContent_FocusWidth) solid var(--sapContent_FocusColor);--_ui5_range_slider_progress_focus_border_radius: .5rem;--_ui5_range_slider_legacy_progress_focus_display: none;--_ui5_range_slider_focus_outline_width: 100%;--_ui5_slider_progress_outline: .0625rem var(--sapContent_FocusStyle) var(--sapContent_FocusColor);--_ui5_range_slider_focus_outline_radius: 0;--_ui5_slider_progress_outline_offset: var(--_ui5-compact-size, -.625rem)  var(--_ui5-cozy-size, -.8125rem);--_ui5_slider_outer_height: var(--_ui5-compact-size, 1.3125rem)  var(--_ui5-cozy-size, 1.6875rem);--_ui5_slider_progress_outline_offset_left: 0;--_ui5_slider_scale_progress_border_radius: .25rem;--_ui5_slider_scale_border: none;--_ui5_slider_root_side_padding: var(--_ui5-compact-size, 0 .75rem)  var(--_ui5-cozy-size, 0 1rem);--_ui5_slider_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_value_state_message_border: none;--_ui5_value_state_header_border: none;--_ui5_input_value_state_icon_display: inline-block;--_ui5_value_state_message_padding: .5rem .5rem .5rem 1.875rem;--_ui5_value_state_message_padding_phone: .5rem .5rem .5rem 2.375rem;--_ui5_value_state_header_padding: .5rem .5rem .5rem 1.875rem;--_ui5_value_state_message_popover_box_shadow: var(--sapContent_Shadow1);--_ui5_value_state_message_icon_width: 1rem;--_ui5_value_state_message_icon_height: 1rem;--_ui5_input_value_state_icon_offset: .5rem;--_ui5_value_state_header_offset: -.25rem;--_ui5_value_state_message_popover_border_radius: var(--sapPopover_BorderCornerRadius);--_ui5_value_state_header_box_shadow_error: inset 0 -.0625rem var(--sapField_InvalidColor);--_ui5_value_state_header_box_shadow_information: inset 0 -.0625rem var(--sapField_InformationColor);--_ui5_value_state_header_box_shadow_success: inset 0 -.0625rem var(--sapField_SuccessColor);--_ui5_value_state_header_box_shadow_warning: inset 0 -.0625rem var(--sapField_WarningColor);--_ui5_value_state_message_line_height: 1.125rem;--_ui5_value_state_message_popover_header_min_height: 2rem;--_ui5_value_state_message_popover_header_min_width: 6rem;--_ui5_value_state_message_popover_header_max_width: 22rem;--_ui5_value_state_message_popover_header_width: auto;--_ui5_value_state_message_icon_offset_phone: 1rem;--_ui5_value_state_header_border_bottom: none;--_ui5-toolbar-padding-left: .5rem;--_ui5-toolbar-padding-right: .5rem;--_ui5-toolbar-item-margin-left: 0;--_ui5-toolbar-item-margin-right: .5rem;--_ui5_numeric_input_error_focused_background: var(--sapField_Focus_Background);--_ui5_numeric_input_button_state_hover_background_color: var(--sapField_Hover_Background);--_ui5_numeric_input_error_hover_background: var(--sapField_Background);--_ui5_numeric_input_border_style: none;--_ui5_numeric_input_border_style_hover: none;--_ui5_numeric_input_error_warning_information_border_style: none;--_ui5_numeric_input_after_border_style: var(--_ui5_input_error_warning_border_style);--_ui5_numeric_input_error_background_color: var(--_ui5_input_input_background_color);--_ui5_numeric_input_button_background_color: transparent;--_ui5_numeric_input_input_border: none;--_ui5_numeric_input_input_margin_top: 0;--_ui5_numeric_input_button_display: inline-flex;--_ui5_numeric_input_button_left: 0;--_ui5_numeric_input_button_right: 0;--_ui5_numeric_input_input_border_focused_after: .125rem solid var(--sapField_Active_BorderColor);--_ui5_numeric_input_input_border_top_bottom_focused_after: 0;--_ui5_numeric_input_input_border_bottom_focused_after: 0;--_ui5_numeric_input_input_border_top_information_focused_after: .0625rem;--_ui5_numeric_input_input_border_bottom_information_focused_after: .0625rem;--_ui5_numeric_input_input_border_radius_focused_after: .25rem;--_ui5_numeric_input_input_information_border_color_focused_after: var(--sapField_InformationColor);--_ui5_numeric_input_input_warning_border_color_focused_after: var(--sapField_WarningColor);--_ui5_numeric_input_input_success_border_color_focused_after: var(--sapField_SuccessColor);--_ui5_numeric_input_input_error_border_color_focused_after: var(--sapField_InvalidColor);--_ui5_numeric_input_disabled_button_background: none;--_ui5_numeric_input_border_color_hover: none;--_ui5_numeric_input_border_hover: none;--_ui5_input_input_background_color: transparent;--_ui5_numeric_input_padding_with_step_buttons: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.5rem);--_ui5_numeric_input_input_error_background_color: inherit;--_ui5_load_more_padding: 0;--_ui5_load_more_border: 1px top solid transparent;--_ui5_load_more_border_radius: none;--_ui5_load_more_outline_width: var(--sapContent_FocusWidth);--_ui5_load_more_border-bottom: var(--sapList_BorderWidth) solid var(--sapList_BorderColor);--_ui5_calendar_height: var(--_ui5-compact-size, 18rem)  var(--_ui5-cozy-size, 24.5rem);--_ui5_calendar_width: var(--_ui5-compact-size, 17.75rem)  var(--_ui5-cozy-size, 20rem);--_ui5_calendar_left_right_padding: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .5rem);--_ui5_calendar_top_bottom_padding: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, 1rem);--_ui5_calendar_header_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_calendar_header_arrow_button_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.5rem);--_ui5_calendar_header_padding: var(--_ui5-compact-size, 0)  var(--_ui5-cozy-size, .25rem 0);--_ui5_calendar_multiple_layout: row;--_ui5_calendar_multiple_gap: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, 1rem);--_ui5_calendar_multiple_width: var(--_ui5-compact-size, calc((var(--_ui5_calendar_width) * 2) + (var(--_ui5_calendar_left_right_padding) * 2)))  var(--_ui5-cozy-size, calc((var(--_ui5_calendar_width) * 2) + (var(--_ui5_calendar_left_right_padding) * 2)));--_ui5_calendar_overlay_top: var(--_ui5-compact-size, 54%)  var(--_ui5-cozy-size, 57%);--_ui5_calendar_overlay_width: var(--_ui5-compact-size, 100%)  var(--_ui5-cozy-size, 16rem);--_ui5_checkbox_root_side_padding: var(--_ui5-compact-size, var(--_ui5_checkbox_wrapped_focus_padding))  var(--_ui5-cozy-size, .6875rem);--_ui5_checkbox_partially_icon_size: var(--_ui5-compact-size, .5714em)  var(--_ui5-cozy-size, .8571em);--_ui5_custom_list_item_rb_min_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_day_picker_item_width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_day_picker_item_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.875rem);--_ui5_day_picker_empty_height: var(--_ui5-compact-size, 2.125rem)  var(--_ui5-cozy-size, 3rem);--_ui5_day_picker_item_justify_content: var(--_ui5-compact-size, flex-end)  var(--_ui5-cozy-size, space-between);--_ui5_dp_item_withsecondtype_font_size: var(--_ui5-compact-size, var(--sapFontSmallSize))  var(--_ui5-cozy-size, var(--sapFontSize));--_ui5_daypicker_item_now_selected_two_calendar_focus_special_day_top: var(--_ui5-compact-size, 1.125rem)  var(--_ui5-cozy-size, 2rem);--_ui5_daypicker_item_now_selected_two_calendar_focus_special_day_right: var(--_ui5-compact-size, 1.125rem)  var(--_ui5-cozy-size, 1.4375rem);--_ui5_dp_two_calendar_item_secondary_text_height: var(--_ui5-compact-size, .75rem)  var(--_ui5-cozy-size, 1rem);--_ui5_dp_two_calendar_item_text_padding_top: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .4375rem);--_ui5_dp_two_calendar_item_secondary_text_padding_block: var(--_ui5-compact-size, 0 .375rem)  var(--_ui5-cozy-size, 0 .5rem);--_ui5_dp_two_calendar_item_secondary_text_padding: var(--_ui5-compact-size, 0 .375rem)  var(--_ui5-cozy-size, 0 .5rem);--_ui5_daypicker_item_now_selected_two_calendar_focus_secondary_text_padding_block: var(--_ui5-compact-size, 0 1rem)  var(--_ui5-cozy-size, 0 .5rem);--_ui5_daypicker_two_calendar_item_selected_focus_margin_bottom: var(--_ui5-compact-size, -.25rem)  var(--_ui5-cozy-size, 0);--_ui5_daypicker_two_calendar_item_selected_focus_padding_right: var(--_ui5-compact-size, .4375rem)  var(--_ui5-cozy-size, .5rem);--_ui5_calendar_multiple_months_height: var(--_ui5-compact-size, var(--_ui5_calendar_height))  var(--_ui5-cozy-size, var(--_ui5_calendar_height));--_ui5-calendar-legend-item-root-focus-offset: -.125rem;--_ui5-calendar-legend-item-box-inner-margin: .5rem;--_ui5_color_picker_slider_progress_container_height: var(--_ui5-compact-size, 1.125rem)  var(--_ui5-cozy-size, 1.625rem);--_ui5_color_picker_slider_container_margin_top: var(--_ui5-compact-size, -.375rem)  var(--_ui5-cozy-size, -.5rem);--_ui5_color_picker_slider_handle_height: var(--_ui5-compact-size, 1.5rem)  var(--_ui5-cozy-size, 2rem);--_ui5_color_picker_slider_handle_width: var(--_ui5-compact-size, .9375rem)  var(--_ui5-cozy-size, 1.0625rem);--_ui5_color_picker_slider_handle_after_height: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.75rem);--_ui5_color_picker_slider_handle_focus_height: var(--_ui5-compact-size, 1.625rem)  var(--_ui5-cozy-size, 2.125rem);--_ui5_color_picker_colors_wrapper_height: var(--_ui5-compact-size, 1.5rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_color_picker_sliders_height: var(--_ui5-compact-size, 2.25rem)  var(--_ui5-cozy-size, 3rem);--_ui5_color_picker_main_color_margin_bottom: var(--_ui5-compact-size, .75rem)  var(--_ui5-cozy-size, 1rem);--_ui5_color_picker_slider_spacing: var(--_ui5-compact-size, .8125rem)  var(--_ui5-cozy-size, .9375rem);--_ui5_color_channel_toggle_button_width: var(--_ui5-compact-size, 1.375rem)  var(--_ui5-cozy-size, 1.625rem);--_ui5_color_channel_toggle_button_margin-top: var(--_ui5-compact-size, -.9375rem)  var(--_ui5-cozy-size, -.75rem);--_ui5_color_channel_hex_input_width: var(--_ui5-compact-size, 4.625rem)  var(--_ui5-cozy-size, 4.8125rem);--_ui5-color_channel_margin_top: var(--_ui5-compact-size, 0rem)  var(--_ui5-cozy-size, .25rem);--_ui5_color-palette-item-height: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.75rem);--_ui5_color-palette-item-hover-height: var(--_ui5-compact-size, 1.625rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5_color-palette-item-margin: var(--_ui5-compact-size, calc(((var(--_ui5_color-palette-item-hover-height) - var(--_ui5_color-palette-item-height)) / 2) + .0625rem))  var(--_ui5-cozy-size, calc(((var(--_ui5_color-palette-item-hover-height) - var(--_ui5_color-palette-item-height)) / 2) + .0625rem));--_ui5_color-palette-row-width: var(--_ui5-compact-size, 8.75rem)  var(--_ui5-cozy-size, 12rem);--_ui5_color-palette-swatch-container-padding: var(--_ui5-compact-size, .1875rem .5rem)  var(--_ui5-cozy-size, .3125rem .6875rem);--_ui5_datetime_picker_width: var(--_ui5-compact-size, 35.5rem)  var(--_ui5-cozy-size, 40.0625rem);--_ui5_datetime_picker_height: var(--_ui5-compact-size, 20.5rem)  var(--_ui5-cozy-size, 25rem);--_ui5_datetime_timeview_width: var(--_ui5-compact-size, 17rem)  var(--_ui5-cozy-size, 17rem);--_ui5_datetime_timeview_phonemode_width: var(--_ui5-compact-size, 18.5rem)  var(--_ui5-cozy-size, 19.5rem);--_ui5_datetime_timeview_phonemode_clocks_width: var(--_ui5-compact-size, 21.125rem)  var(--_ui5-cozy-size, 24.5rem);--_ui5_datetime_dateview_phonemode_margin_bottom: var(--_ui5-compact-size, 3.125rem)  var(--_ui5-cozy-size, 0);--_ui5_popup_footer_height: var(--_ui5-compact-size, 2.5rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_dialog_content_min_height: var(--_ui5-compact-size, 2.5rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_input_inner_padding: var(--_ui5-compact-size, 0 .5rem)  var(--_ui5-cozy-size, 0 .625rem);--_ui5_input_inner_padding_with_icon: var(--_ui5-compact-size, 0 .25rem 0 .5rem)  var(--_ui5-cozy-size, 0 .25rem 0 .625rem);--_ui5_input_inner_space_to_tokenizer: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .125rem);--_ui5_input_inner_space_to_n_more_text: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_input_inner_with_tokenizer_padding_inline_end: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .3125rem);--_ui5_list_no_data_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_list_item_cb_margin_right: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, 0);--_ui5_list_item_title_size: var(--_ui5-compact-size, var(--sapFontSize))  var(--_ui5-cozy-size, var(--sapFontLargeSize));--_ui5_list_no_data_font_size: var(--_ui5-compact-size, var(--sapFontSize))  var(--_ui5-cozy-size, var(--sapFontLargeSize));--_ui5_list_item_img_size: 3rem;--_ui5_list_item_img_top_margin: var(--_ui5-compact-size, .55rem)  var(--_ui5-cozy-size, .5rem);--_ui5_list_item_img_bottom_margin: .5rem;--_ui5_list_item_img_hn_margin: .75rem;--_ui5_list_item_dropdown_base_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.5rem);--_ui5_list_item_base_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, var(--sapElement_LineHeight));--_ui5_list_item_base_padding: var(--_ui5-compact-size, 0 1rem)  var(--_ui5-cozy-size, 0 1rem);--_ui5_list_item_icon_size: var(--_ui5-compact-size, 1rem)  var(--_ui5-cozy-size, 1.125rem);--_ui5_list_item_icon_padding-inline-end: .75rem;--_ui5_list_item_selection_btn_margin_top: var(--_ui5-compact-size, calc(-1 * var(--_ui5_checkbox_wrapper_padding)))  var(--_ui5-cozy-size, calc(-1 * var(--_ui5_checkbox_wrapper_padding)));--_ui5_list_item_content_vertical_offset: var(--_ui5-compact-size, calc((var(--_ui5_list_item_base_height) - var(--_ui5_list_item_title_size)) / 2))  var(--_ui5-cozy-size, calc((var(--_ui5_list_item_base_height) - var(--_ui5_list_item_title_size)) / 2));--_ui5_group_header_list_item_height: 2.75rem;--_ui5_month_picker_item_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_list_buttons_left_space: var(--_ui5-compact-size, .125rem)  var(--_ui5-cozy-size, .125rem);--_ui5_form_item_min_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.813rem);--_ui5_form_item_padding: var(--_ui5-compact-size, .25rem)  var(--_ui5-cozy-size, .65rem);--_ui5-form-group-heading-height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_popup_default_header_height: var(--_ui5-compact-size, 2.5rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_year_picker_item_height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_token_height: var(--_ui5-compact-size, 1.25rem)  var(--_ui5-cozy-size, 1.625rem);--_ui5_token_icon_size: var(--_ui5-compact-size, .75rem)  var(--_ui5-cozy-size, .75rem);--_ui5_tc_item_text: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 3rem);--_ui5_tc_item_height: var(--_ui5-compact-size, 4rem)  var(--_ui5-cozy-size, 4.75rem);--_ui5_tc_item_text_only_height: 2.75rem;--_ui5_tc_item_text_only_with_additional_text_height: 3.75rem;--_ui5_tc_item_text_line_height: var(--_ui5-compact-size, 1.325rem)  var(--_ui5-cozy-size, 1.325rem);--_ui5_tc_item_icon_circle_size: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_tc_item_icon_size: var(--_ui5-compact-size, 1rem)  var(--_ui5-cozy-size, 1.25rem);--_ui5_tc_item_add_text_margin_top: var(--_ui5-compact-size, .3125rem)  var(--_ui5-cozy-size, .375rem);--_ui5_radio_button_label_side_padding: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, .6875rem);--_ui5_radio_button_inner_size: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5_radio_button_svg_size: var(--_ui5-compact-size, 1.1429em)  var(--_ui5-cozy-size, 1.5714em);--_ui5-responsive_popover_header_height: var(--_ui5-compact-size, 2.5rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5-tree-indent-step: var(--_ui5-compact-size, .5rem)  var(--_ui5-cozy-size, 1.5rem);--_ui5-tree-toggle-box-width: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2.75rem);--_ui5-tree-toggle-box-height: var(--_ui5-compact-size, 1.5rem)  var(--_ui5-cozy-size, 2.25rem);--_ui5-tree-toggle-icon-size: var(--_ui5-compact-size, .8125rem)  var(--_ui5-cozy-size, 1.0625rem);--_ui5_split_button_middle_separator_top: var(--_ui5-compact-size, .3125rem)  var(--_ui5-cozy-size, .625rem);--_ui5_split_button_middle_separator_height: var(--_ui5-compact-size, 1rem)  var(--_ui5-cozy-size, 1rem);--_ui5-toolbar-separator-height: var(--_ui5-compact-size, 1.5rem)  var(--_ui5-cozy-size, 2rem);--_ui5-toolbar-height: var(--_ui5-compact-size, var(--sapElement_Compact_LineHeight))  var(--_ui5-cozy-size, var(--sapElement_LineHeight));--_ui5_toolbar_overflow_padding: var(--_ui5-compact-size, .1875rem .375rem)  var(--_ui5-cozy-size, .25rem .5rem);--_ui5_dynamic_page_title_actions_separator_height: var(--_ui5-compact-size, var(--_ui5-toolbar-separator-height))  var(--_ui5-cozy-size, var(--_ui5-toolbar-separator-height));--_ui5-shellbar-separator-height: var(--_ui5-compact-size, 2rem)  var(--_ui5-cozy-size, 2rem);--___ui5-test-cozy-only: red;--___ui5-test-both: var(--_ui5-compact-size, blue)  var(--_ui5-cozy-size, red);--___ui5-test-compact-only: var(--_ui5-compact-size, blue) var(--_ui5-cozy-size, var(--_ui5-f2d95f8));--_ui5_slider_tooltip_height: var(--_ui5-compact-size, 1.375rem) var(--_ui5-cozy-size, var(--_ui5-f2d95f8));--_ui5_slider_tooltip_padding: var(--_ui5-compact-size, .25rem) var(--_ui5-cozy-size, var(--_ui5-f2d95f8));--_ui5_numeric_input_min_width: var(--_ui5-compact-size, 6rem) var(--_ui5-cozy-size, var(--_ui5-f2d95f8));--_ui5_rotation_90deg: rotate(90deg);--_ui5_rotation_minus_90deg: rotate(-90deg);--_ui5_icon_transform_scale: none;--_ui5_panel_toggle_btn_rotation: var(--_ui5_rotation_90deg);--_ui5_popover_upward_arrow_margin: .1875rem 0 0 .1875rem;--_ui5_popover_right_arrow_margin: .1875rem 0 0 -.375rem;--_ui5_popover_downward_arrow_margin: -.375rem 0 0 .125rem;--_ui5_popover_left_arrow_margin: .125rem 0 0 .25rem;--_ui5_dialog_resize_cursor: se-resize;--_ui5_menu_submenu_margin_offset: -.25rem 0}:dir(rtl){--_ui5_icon_transform_scale: scale(-1, 1);--_ui5_panel_toggle_btn_rotation: var(--_ui5_rotation_minus_90deg);--_ui5_popover_upward_arrow_margin: .1875rem .125rem 0 0;--_ui5_popover_right_arrow_margin: .1875rem .25rem 0 0;--_ui5_popover_downward_arrow_margin: -.4375rem .125rem 0 0;--_ui5_popover_left_arrow_margin: .1875rem -.375rem 0 0;--_ui5_dialog_resize_cursor:sw-resize;--_ui5_menu_submenu_margin_offset: 0 -.25rem;--_ui5_segmented_btn_item_border_left: .0625rem;--_ui5_segmented_btn_item_border_right: .0625rem;--_ui5_progress_indicator_bar_border_radius: .5rem;--_ui5_progress_indicator_remaining_bar_border_radius: .25rem}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var iconCss = `:host{-webkit-tap-highlight-color:rgba(0,0,0,0)}:host([hidden]){display:none}:host([invalid]){display:none}:host(:not([hidden]).ui5_hovered){opacity:.7}:host{display:inline-block;width:1rem;height:1rem;font-size:1rem;color:var(--sapContent_IconColor);fill:currentColor;outline:none}:host([design="Contrast"]){color:var(--sapContent_ContrastIconColor)}:host([design="Critical"]){color:var(--sapCriticalElementColor)}:host([design="Information"]){color:var(--sapInformativeElementColor)}:host([design="Negative"]){color:var(--sapNegativeElementColor)}:host([design="Neutral"]){color:var(--sapNeutralElementColor)}:host([design="NonInteractive"]){color:var(--sapContent_NonInteractiveIconColor)}:host([design="Positive"]){color:var(--sapPositiveElementColor)}:host([mode="Interactive"][desktop]) .ui5-icon-root:focus,:host([mode="Interactive"]) .ui5-icon-root:focus-visible{outline:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);border-radius:var(--ui5-icon-focus-border-radius)}.ui5-icon-root{display:flex;height:100%;width:100%;outline:none;vertical-align:top;box-sizing:border-box;align-items:center;justify-content:center;font-size:inherit;line-height:1}:host([mode="Interactive"]){cursor:pointer}.ui5-icon-root:not([dir=ltr])>g{transform:var(--_ui5_icon_transform_scale);transform-origin:center}
`;

    var __decorate$4 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Icon_1;
    const ICON_NOT_FOUND = "ICON_NOT_FOUND";
    /**
     * @class
     * ### Overview
     *
     * The `ui5-icon` component represents an SVG icon.
     * There are two main scenarios how the `ui5-icon` component is used:
     * as a purely decorative element,
     * or as an interactive element that can be focused and clicked.
     *
     * ### Usage
     *
     * 1. **Get familiar with the icons collections.**
     *
     * Before displaying an icon, you need to explore the icons collections to find and import the desired icon.
     *
     * Currently there are 3 icons collection, available as 3 npm packages:
     *
     * - [@ui5/webcomponents-icons](https://www.npmjs.com/package/@ui5/webcomponents-icons) represents the "SAP-icons" collection and includes the following
     * [icons](https://sdk.openui5.org/test-resources/sap/m/demokit/iconExplorer/webapp/index.html#/overview/SAP-icons).
     * - [@ui5/webcomponents-icons-tnt](https://www.npmjs.com/package/@ui5/webcomponents-icons-tnt) represents the "tnt" collection and includes the following
     * [icons](https://sdk.openui5.org/test-resources/sap/m/demokit/iconExplorer/webapp/index.html#/overview/SAP-icons-TNT).
     * - [@ui5/webcomponents-icons-business-suite](https://www.npmjs.com/package/@ui5/webcomponents-icons-business-suite) represents the "business-suite" collection and includes the following
     * [icons](https://ui5.sap.com/test-resources/sap/m/demokit/iconExplorer/webapp/index.html#/overview/BusinessSuiteInAppSymbols).
     *
     * 2. **After exploring the icons collections, add one or more of the packages as dependencies to your project.**
     *
     * `npm i @ui5/webcomponents-icons`
     * `npm i @ui5/webcomponents-icons-tnt`
     * `npm i @ui5/webcomponents-icons-business-suite`
     *
     * 3. **Then, import the desired icon**.
     *
     * `import "@ui5/\{package_name\}/dist/\{icon_name\}.js";`
     *
     * **For Example**:
     *
     * For the standard "SAP-icons" icon collection, import an icon from the `@ui5/webcomponents-icons` package:
     *
     * `import "@ui5/webcomponents-icons/dist/employee.js";`
     *
     * For the "tnt" (SAP Fiori Tools) icon collection, import an icon from the `@ui5/webcomponents-icons-tnt` package:
     *
     * `import "@ui5/webcomponents-icons-tnt/dist/antenna.js";`
     *
     * For the "business-suite" (SAP Business Suite) icon collection, import an icon from the `@ui5/webcomponents-icons-business-suite` package:
     *
     * `import "@ui5/webcomponents-icons-business-suite/dist/ab-testing.js";`
     *
     * 4. **Display the icon using the `ui5-icon` web component.**
     * Set the icon collection ("SAP-icons", "tnt" or "business-suite" - "SAP-icons" is the default icon collection and can be skipped)
     * and the icon name to the `name` property.
     *
     * `<ui5-icon name="employee"></ui5-icon>`
     * `<ui5-icon name="tnt/antenna"></ui5-icon>`
     * `<ui5-icon name="business-suite/ab-testing"></ui5-icon>`
     *
     * ### Keyboard Handling
     *
     * - [Space] / [Enter] or [Return] - Fires the `click` event if the `mode` property is set to `Interactive`.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Icon.js";`
     * @csspart root - Used to style the outermost wrapper of the `ui5-icon`.
     * @constructor
     * @extends UI5Element
     * @implements {IIcon}
     * @public
     */
    let Icon = Icon_1 = class Icon extends webcomponentsBase.b {
        constructor() {
            super(...arguments);
            /**
             * Defines the component semantic design.
             * @default "Default"
             * @public
             * @since 1.9.2
             */
            this.design = "Default";
            /**
             * Defines whether the component should have a tooltip.
             *
             * **Note:** The tooltip text should be provided via the `accessible-name` property.
             * @default false
             * @public
             */
            this.showTooltip = false;
            /**
             * Defines the mode of the component.
             * @default "Decorative"
             * @public
             * @since 2.0.0
             */
            this.mode = "Decorative";
            /**
             * @private
             */
            this.pathData = [];
            /**
            * @private
            */
            this.invalid = false;
        }
        _onclick(e) {
            if (this.mode !== IconMode$1.Interactive) {
                if (this.mode === IconMode$1.Image) {
                    e.stopPropagation();
                }
                return;
            }
            // prevents the native browser "click" event from firing
            e.stopImmediatePropagation();
            this.fireDecoratorEvent("click");
        }
        _onkeydown(e) {
            if (this.mode !== IconMode$1.Interactive) {
                return;
            }
            if (webcomponentsBase.b$1(e)) {
                this.fireDecoratorEvent("click");
            }
            if (webcomponentsBase.A(e)) {
                e.preventDefault(); // prevent scrolling
            }
        }
        _onkeyup(e) {
            if (this.mode === IconMode$1.Interactive && webcomponentsBase.A(e)) {
                this.fireDecoratorEvent("click");
            }
        }
        /**
        * Enforce "ltr" direction, based on the icons collection metadata.
        */
        get _dir() {
            return this.ltr ? "ltr" : undefined;
        }
        get effectiveAriaHidden() {
            return this.mode === IconMode$1.Decorative ? "true" : undefined;
        }
        get _tabIndex() {
            return this.mode === IconMode$1.Interactive ? 0 : undefined;
        }
        get effectiveAccessibleRole() {
            switch (this.mode) {
                case IconMode$1.Interactive:
                    return "button";
                case IconMode$1.Decorative:
                    return "presentation";
                default:
                    return "img";
            }
        }
        onEnterDOM() {
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
        }
        async onBeforeRendering() {
            if (this.fontIcon.length) {
                // Font-based icon via slot — skip registry, accessibility is app's responsibility
                if (!this.accessibleName) {
                    this.effectiveAccessibleName = undefined;
                }
                else {
                    this.effectiveAccessibleName = this.accessibleName;
                }
                return;
            }
            const name = this.name;
            if (!name) {
                return;
            }
            let iconData = webcomponentsBase.D(name);
            if (!iconData) {
                iconData = await webcomponentsBase.n(name);
            }
            if (!iconData) {
                this.invalid = true;
                /* eslint-disable-next-line */
                return console.warn(`Required icon is not registered. Invalid icon name: ${this.name}`);
            }
            if (iconData === ICON_NOT_FOUND) {
                this.invalid = true;
                /* eslint-disable-next-line */
                return console.warn(`Required icon is not registered. You can either import the icon as a module in order to use it e.g. "@ui5/webcomponents-icons/dist/${name.replace("sap-icon://", "")}.js", or setup a JSON build step and import "@ui5/webcomponents-icons/dist/AllIcons.js".`);
            }
            this.viewBox = iconData.viewBox || "0 0 512 512";
            if ("customTemplate" in iconData && iconData.customTemplate) {
                this.customTemplate = webcomponentsBase.n$1(iconData.customTemplate, this);
            }
            if ("customTemplateAsString" in iconData) {
                this.customTemplateAsString = iconData.customTemplateAsString;
            }
            // in case a new valid name is set, show the icon
            this.invalid = false;
            if ("pathData" in iconData && iconData.pathData) {
                this.pathData = Array.isArray(iconData.pathData) ? iconData.pathData : [iconData.pathData];
            }
            this.accData = iconData.accData;
            this.ltr = iconData.ltr;
            this.packageName = iconData.packageName;
            if (this.accessibleName) {
                this.effectiveAccessibleName = this.accessibleName;
            }
            else if (this.accData) {
                if (this.packageName) {
                    const i18nBundle = await webcomponentsBase.f$2(this.packageName);
                    this.effectiveAccessibleName = i18nBundle.getText(this.accData) || undefined;
                }
                else {
                    this.effectiveAccessibleName = this.accData?.defaultText || undefined;
                }
            }
            else {
                this.effectiveAccessibleName = undefined;
            }
        }
        get hasFontIcon() {
            return this.fontIcon.length > 0;
        }
        get hasIconTooltip() {
            return this.showTooltip && this.effectiveAccessibleName;
        }
        _getAriaTypeDescription() {
            switch (this.mode) {
                case IconMode$1.Interactive:
                    return Icon_1.i18nBundle.getText(ICON_ARIA_TYPE_INTERACTIVE);
                case IconMode$1.Image:
                    return Icon_1.i18nBundle.getText(ICON_ARIA_TYPE_IMAGE);
                default:
                    return "";
            }
        }
        get accessibilityInfo() {
            if (this.mode === IconMode$1.Decorative) {
                return {};
            }
            return {
                role: this.effectiveAccessibleRole,
                type: this._getAriaTypeDescription(),
                description: this.effectiveAccessibleName,
            };
        }
    };
    __decorate$4([
        webcomponentsBase.s()
    ], Icon.prototype, "design", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], Icon.prototype, "name", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], Icon.prototype, "accessibleName", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], Icon.prototype, "showTooltip", void 0);
    __decorate$4([
        webcomponentsBase.s()
    ], Icon.prototype, "mode", void 0);
    __decorate$4([
        webcomponentsBase.d({ type: HTMLElement })
    ], Icon.prototype, "fontIcon", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Array, noAttribute: true })
    ], Icon.prototype, "pathData", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Object, noAttribute: true })
    ], Icon.prototype, "accData", void 0);
    __decorate$4([
        webcomponentsBase.s({ type: Boolean })
    ], Icon.prototype, "invalid", void 0);
    __decorate$4([
        webcomponentsBase.s({ noAttribute: true })
    ], Icon.prototype, "effectiveAccessibleName", void 0);
    __decorate$4([
        i$2("@ui5/webcomponents")
    ], Icon, "i18nBundle", void 0);
    Icon = Icon_1 = __decorate$4([
        webcomponentsBase.m({
            tag: "ui5-icon",
            languageAware: true,
            themeAware: true,
            renderer: y$1,
            template: IconTemplate,
            styles: iconCss,
        })
        /**
         * Fired when the component is activated by mouse/touch, keyboard (Enter or Space),
         * or screen reader virtual cursor activation.
         *
         * **Note:** The event will not be fired if the `mode` property is set to `Decorative` or `Image`.
         * @public
         * @since 2.11.0
         */
        ,
        l$4("click", {
            bubbles: true,
        })
    ], Icon);
    Icon.define();
    var Icon$1 = Icon;

    const ICON_DECLINE = { key: "ICON_DECLINE", defaultText: "Decline" };
    const ICON_ERROR = { key: "ICON_ERROR", defaultText: "Error" };
    const ICON_EXIT_FULL_SCREEN = { key: "ICON_EXIT_FULL_SCREEN", defaultText: "Exit Full Screen" };
    const ICON_FULL_SCREEN = { key: "ICON_FULL_SCREEN", defaultText: "Enter Full Screen" };

    const name$b = "decline";
    const pathData$b = "m2.205 2.96.752-.789A.559.559 0 0 1 3.367 2c.137 0 .263.057.377.171l4.239 4.286 4.273-4.286A.522.522 0 0 1 12.633 2a.56.56 0 0 1 .41.171l.752.789c.273.251.273.514 0 .789L9.555 8l4.24 4.286c.25.251.25.503 0 .754l-.752.789c-.183.114-.32.171-.41.171-.069 0-.194-.057-.377-.171L7.983 9.543l-4.24 4.286a.522.522 0 0 1-.375.171c-.092 0-.228-.057-.41-.171l-.753-.789c-.25-.251-.25-.503 0-.754L6.445 8l-4.24-4.251c-.273-.275-.273-.538 0-.789Z";
    const ltr$b = false;
    const accData$3 = ICON_DECLINE;
    const viewBox$b = "0 0 16 16";
    const collection$b = "SAP-icons-v4";
    const packageName$b = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$b, { pathData: pathData$b, ltr: ltr$b, viewBox: viewBox$b, accData: accData$3, collection: collection$b, packageName: packageName$b });

    const name$a = "decline";
    const pathData$a = "M11.72 3.22a.75.75 0 1 1 1.06 1.06L9.06 8l3.72 3.72a.75.75 0 1 1-1.06 1.06L8 9.06l-3.72 3.72a.75.75 0 0 1-1.06-1.06L6.94 8 3.22 4.28a.75.75 0 1 1 1.06-1.06L8 6.94l3.72-3.72Z";
    const ltr$a = false;
    const accData$2 = ICON_DECLINE;
    const viewBox$a = "0 0 16 16";
    const collection$a = "SAP-icons-v5";
    const packageName$a = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$a, { pathData: pathData$a, ltr: ltr$a, viewBox: viewBox$a, accData: accData$2, collection: collection$a, packageName: packageName$a });

    var decline = "decline";

    const name$9 = "error";
    const pathData$9 = "M16 8a7.731 7.731 0 0 1-.64 3.125c-.428.98-1 1.828-1.72 2.547a8.025 8.025 0 0 1-2.53 1.703A7.785 7.785 0 0 1 8 16a7.73 7.73 0 0 1-3.125-.64c-.98-.428-1.828-1-2.547-1.72a7.977 7.977 0 0 1-1.703-2.546A7.82 7.82 0 0 1 0 8a7.864 7.864 0 0 1 2.344-5.672A8.214 8.214 0 0 1 4.89.625 7.785 7.785 0 0 1 8 0c1.104 0 2.14.208 3.11.625a8.08 8.08 0 0 1 2.546 1.719 8.081 8.081 0 0 1 1.719 2.547C15.792 5.859 16 6.896 16 8Zm-3.531 3.375c.125-.125.125-.25 0-.375L9.78 8.312c-.125-.124-.125-.25 0-.374l2.531-2.532c.126-.125.126-.25 0-.375l-1.156-1.156c-.041-.042-.104-.063-.187-.063-.084 0-.146.021-.188.063L8.187 6.438c-.02.062-.083.093-.187.093-.063 0-.125-.031-.188-.093L5.188 3.844c-.02-.042-.083-.063-.187-.063-.083 0-.146.021-.188.063L3.657 5c-.125.125-.125.25 0 .375L6.25 7.938c.125.125.125.25 0 .375l-2.594 2.562a.312.312 0 0 0-.078.188c-.01.083.016.145.078.187l1.125 1.156a.48.48 0 0 0 .188.063c.083 0 .146-.021.187-.063l2.657-2.625c.041-.041.104-.062.187-.062s.146.02.188.062l2.75 2.75a.479.479 0 0 0 .187.063.48.48 0 0 0 .188-.063l1.156-1.156Z";
    const ltr$9 = false;
    const accData$1 = ICON_ERROR;
    const viewBox$9 = "0 0 16 16";
    const collection$9 = "SAP-icons-v4";
    const packageName$9 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$9, { pathData: pathData$9, ltr: ltr$9, viewBox: viewBox$9, accData: accData$1, collection: collection$9, packageName: packageName$9 });

    const name$8 = "error";
    const pathData$8 = "M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm3.707 4.293a1 1 0 0 0-1.414 0L8 6.586 5.707 4.293a1 1 0 1 0-1.414 1.414L6.586 8l-2.293 2.293a1 1 0 1 0 1.414 1.414L8 9.414l2.293 2.293a1 1 0 1 0 1.414-1.414L9.414 8l2.293-2.293a1 1 0 0 0 0-1.414Z";
    const ltr$8 = false;
    const accData = ICON_ERROR;
    const viewBox$8 = "0 0 16 16";
    const collection$8 = "SAP-icons-v5";
    const packageName$8 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$8, { pathData: pathData$8, ltr: ltr$8, viewBox: viewBox$8, accData, collection: collection$8, packageName: packageName$8 });

    var error = "error";

    const name$7 = "alert";
    const pathData$7 = "M15.656 12.688c.104.208.182.411.235.609.052.198.088.39.109.578v.156c0 .646-.24 1.136-.719 1.469-.479.333-1 .5-1.562.5H2.313c-.271 0-.542-.042-.813-.125a2.332 2.332 0 0 1-.734-.375 1.932 1.932 0 0 1-.532-.625A2.033 2.033 0 0 1 0 14.031c0-.27.042-.505.125-.703.083-.198.177-.411.281-.64l5.782-10.5C6.625 1.395 7.26 1 8.094 1c.791 0 1.406.396 1.844 1.188l5.718 10.5Zm-7.625-7.72c-.27 0-.515.084-.734.25-.219.167-.328.438-.328.813.02.146.041.271.062.375.063.521.11 1.021.14 1.5.032.48.069 1.115.11 1.907 0 .229.078.395.235.5a.91.91 0 0 0 .515.156c.459 0 .698-.219.719-.656l.063-1.126.28-2.656c0-.375-.109-.646-.327-.812a1.182 1.182 0 0 0-.735-.25Zm0 9.345c.417 0 .745-.126.985-.376s.359-.583.359-1c0-.395-.12-.718-.36-.968-.239-.25-.567-.375-.984-.375-.416 0-.745.125-.984.375-.24.25-.36.573-.36.969 0 .416.12.75.36 1s.568.374.984.374Z";
    const ltr$7 = false;
    const viewBox$7 = "0 0 16 16";
    const collection$7 = "SAP-icons-v4";
    const packageName$7 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$7, { pathData: pathData$7, ltr: ltr$7, viewBox: viewBox$7, collection: collection$7, packageName: packageName$7 });

    const name$6 = "alert";
    const pathData$6 = "M6.491 1.856C7.17.716 8.821.714 9.5 1.855l6.249 10.504c.694 1.166-.147 2.644-1.504 2.644H1.752c-1.357 0-2.197-1.478-1.504-2.644L6.491 1.856Zm1.503 9.138a1 1 0 1 0 0 2 1 1 0 0 0 0-2Zm0-7a1 1 0 0 0-1 1v4a1 1 0 0 0 2 0v-4a1 1 0 0 0-1-1Z";
    const ltr$6 = false;
    const viewBox$6 = "0 0 16 16";
    const collection$6 = "SAP-icons-v5";
    const packageName$6 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$6, { pathData: pathData$6, ltr: ltr$6, viewBox: viewBox$6, collection: collection$6, packageName: packageName$6 });

    var alert = "alert";

    const name$5 = "sys-enter-2";
    const pathData$5 = "M16 8a7.863 7.863 0 0 1-.625 3.14 8.026 8.026 0 0 1-1.703 2.532 7.979 7.979 0 0 1-2.547 1.703c-.98.417-2.02.625-3.125.625a7.863 7.863 0 0 1-5.672-2.344A8.215 8.215 0 0 1 .625 11.11 7.786 7.786 0 0 1 0 8c0-1.104.214-2.146.64-3.125.428-.98 1-1.828 1.72-2.547A7.977 7.977 0 0 1 4.905.625 7.82 7.82 0 0 1 8 0c1.104 0 2.146.208 3.125.625.98.417 1.828.984 2.547 1.703a7.979 7.979 0 0 1 1.703 2.547c.417.98.625 2.02.625 3.125Zm-3.688-2.719c.084-.166.073-.302-.03-.406L11.155 3.75a.297.297 0 0 0-.25-.125c-.104 0-.187.052-.25.156l-3.25 5.406c-.062.021-.104.021-.125 0L5.094 7.563c-.084-.063-.157-.094-.219-.094-.063 0-.11.02-.14.062a.917.917 0 0 1-.079.094L3.75 8.906c-.125.167-.104.313.063.438l3.53 2.969c.042.041.115.062.22.062a.297.297 0 0 0 .25-.125l4.5-6.969Z";
    const ltr$5 = true;
    const viewBox$5 = "0 0 16 16";
    const collection$5 = "SAP-icons-v4";
    const packageName$5 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$5, { pathData: pathData$5, ltr: ltr$5, viewBox: viewBox$5, collection: collection$5, packageName: packageName$5 });

    const name$4 = "sys-enter-2";
    const pathData$4 = "M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm3.707 5.793a1 1 0 0 0-1.414 0L7.5 8.586 6.207 7.293a1 1 0 1 0-1.414 1.414l2 2a1 1 0 0 0 1.414 0l3.5-3.5a1 1 0 0 0 0-1.414Z";
    const ltr$4 = true;
    const viewBox$4 = "0 0 16 16";
    const collection$4 = "SAP-icons-v5";
    const packageName$4 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$4, { pathData: pathData$4, ltr: ltr$4, viewBox: viewBox$4, collection: collection$4, packageName: packageName$4 });

    var sysEnter2 = "sys-enter-2";

    const name$3 = "information";
    const pathData$3 = "M0 8c0-1.104.214-2.146.64-3.125.428-.98 1-1.828 1.72-2.547A7.977 7.977 0 0 1 4.905.625 7.82 7.82 0 0 1 8 0a7.863 7.863 0 0 1 5.672 2.344 8.216 8.216 0 0 1 1.703 2.547C15.792 5.859 16 6.896 16 8a7.863 7.863 0 0 1-.625 3.14 8.026 8.026 0 0 1-1.703 2.532 7.979 7.979 0 0 1-2.547 1.703c-.98.417-2.02.625-3.125.625a7.863 7.863 0 0 1-5.672-2.344A8.215 8.215 0 0 1 .625 11.11 7.786 7.786 0 0 1 0 8Zm6 3.5v1.031h4V11.5H9V6.719c0-.125-.073-.188-.219-.188h-2.75V7.5h1v4H6Zm1.063-6.281c.291.229.604.343.937.343.354 0 .661-.12.922-.359.26-.24.39-.536.39-.89 0-.396-.135-.72-.406-.97A1.235 1.235 0 0 0 8 2.97c-.396 0-.714.13-.953.39-.24.26-.36.579-.36.954 0 .354.125.656.375.906Z";
    const ltr$3 = false;
    const viewBox$3 = "0 0 16 16";
    const collection$3 = "SAP-icons-v4";
    const packageName$3 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$3, { pathData: pathData$3, ltr: ltr$3, viewBox: viewBox$3, collection: collection$3, packageName: packageName$3 });

    const name$2 = "information";
    const pathData$2 = "M8 0a8 8 0 1 1 0 16A8 8 0 0 1 8 0Zm0 7a1 1 0 0 0-1 1v4a1 1 0 1 0 2 0V8a1 1 0 0 0-1-1Zm0-4a1 1 0 1 0 0 2 1 1 0 0 0 0-2Z";
    const ltr$2 = false;
    const viewBox$2 = "0 0 16 16";
    const collection$2 = "SAP-icons-v5";
    const packageName$2 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$2, { pathData: pathData$2, ltr: ltr$2, viewBox: viewBox$2, collection: collection$2, packageName: packageName$2 });

    var information = "information";

    /**
     * Popover horizontal align types.
     * @public
     */
    var PopoverHorizontalAlign;
    (function (PopoverHorizontalAlign) {
        /**
         * Popover is centered.
         * @public
         */
        PopoverHorizontalAlign["Center"] = "Center";
        /**
         * Popover is aligned with the start of the target.
         * @public
         */
        PopoverHorizontalAlign["Start"] = "Start";
        /**
         * Popover is aligned with the end of the target.
         * @public
         */
        PopoverHorizontalAlign["End"] = "End";
        /**
         * Popover is stretched.
         * @public
         */
        PopoverHorizontalAlign["Stretch"] = "Stretch";
    })(PopoverHorizontalAlign || (PopoverHorizontalAlign = {}));
    var PopoverHorizontalAlign$1 = PopoverHorizontalAlign;

    const r$1=()=>{const e=webcomponentsBase.t();return e&&typeof e.focus=="function"?e:null},a$2=e=>{const n=r$1();return n?l$1(e,n):false},l$1=(e,n)=>{let t=e;if(t.shadowRoot&&(t=Array.from(t.shadowRoot.children).find(c=>c.localName!=="style"),!t))return  false;if(t===n)return  true;const o=t.localName==="slot"?t.assignedNodes():t.children;return o?Array.from(o).some(s=>l$1(s,n)):false},m$1=(e,n,t)=>e>=t.left&&e<=t.right&&n>=t.top&&n<=t.bottom,f=(e,n)=>{let t,o;if(e instanceof MouseEvent)t=e.clientX,o=e.clientY;else {const s=e.touches[0];t=s.clientX,o=s.clientY;}return m$1(t,o,n)};function d$2(e){return "isUI5Element"in e&&"_show"in e}const i$1=e=>{const n=e.parentElement||e.getRootNode&&e.getRootNode().host;return n&&(d$2(n)||n===document.documentElement)?n:i$1(n)};

    const m=(t,a,e)=>Math.min(Math.max(t,a),Math.max(a,e));

    const e$1={toAttribute(t){return t instanceof HTMLElement?null:t},fromAttribute(t){return t}};

    const i=t=>{if(t.nodeName==="SLOT")return  false;const e=window.getComputedStyle(t);return e.display!=="contents"&&t.offsetWidth<=0&&t.offsetHeight<=0||e.visibility==="hidden"};

    const n$1=/^(?:a|area)$/i,a$1=/^(?:input|select|textarea|button)$/i,r=e=>{if(e.disabled)return  false;const t=e.getAttribute("tabindex");return t!=null?parseInt(t)>=0:a$1.test(e.nodeName)||n$1.test(e.nodeName)&&!!e.href};

    const c=e=>e.hasAttribute("data-ui5-focus-trap"),d$1=e=>{const l=getComputedStyle(e);return e.scrollHeight>e.clientHeight&&["scroll","auto"].indexOf(l.overflowY)>=0||e.scrollWidth>e.clientWidth&&["scroll","auto"].indexOf(l.overflowX)>=0},b=async(e,l)=>!e||i(e)?null:u$1(e,true),H=async(e,l)=>!e||i(e)?null:u$1(e,false),T=e=>e.hasAttribute("data-ui5-focus-redirect")||!i(e),L=e=>{if(webcomponentsBase.y$1(e)){const l=e.getAttribute("tabindex");if(l!==null&&parseInt(l)<0)return  true}return  false},u$1=async(e,l,r$1)=>{let t,s,n=-1;e.shadowRoot?t=l?e.shadowRoot.firstElementChild:e.shadowRoot.lastElementChild:e instanceof HTMLSlotElement&&e.assignedNodes()?(s=e.assignedElements(),n=l?0:s.length-1,t=s[n]):t=l?e.firstElementChild:e.lastElementChild;let i$1;for(;t;){const m=t;if(!i(m)&&!L(m)){if(webcomponentsBase.y$1(t)&&(await t._waitForDomRef(),t=t.getDomRef()),!t||i(t))return null;if(t.nodeType===1&&T(t)&&!c(t)){if(r(t)||(i$1=await u$1(t,l),!webcomponentsBase.h()&&!i$1&&d$1(t)))return t&&typeof t.focus=="function"?t:null;if(i$1)return i$1&&typeof i$1.focus=="function"?i$1:null}}t=l?m.nextElementSibling:m.previousElementSibling,s&&!s[n].contains(t)&&(n=l?n+1:n-1,t=s[n]);}return null};

    function n(e){return e.toLowerCase()}

    let o;const s=[],l=e=>{e.style.position="absolute",e.style.clip="rect(1px,1px,1px,1px)",e.style.userSelect="none",e.style.left="-1000px",e.style.top="-1000px",e.style.pointerEvents="none";},p=()=>{const e=document.createElement("span"),t=document.createElement("span");return e.classList.add("ui5-invisiblemessage-polite"),t.classList.add("ui5-invisiblemessage-assertive"),e.setAttribute("aria-live","polite"),t.setAttribute("aria-live","assertive"),e.setAttribute("role","alert"),t.setAttribute("role","alert"),l(e),l(t),{polite:e,assertive:t}};webcomponentsBase.O(()=>{if(o)return;o=p();const e=webcomponentsBase.o("ui5-announcement-area");e.appendChild(o.polite),e.appendChild(o.assertive);});const u=e=>{if(s.some(n=>n.container===e))return;const t=p();e.appendChild(t.polite),e.appendChild(t.assertive),s.push({container:e,spans:t});},d=e=>{const t=s.findIndex(i=>i.container===e);if(t===-1)return;const[n]=s.splice(t,1);n.spans.polite.remove(),n.spans.assertive.remove();},v=(e,t)=>{let n=o;for(let a=s.length-1;a>=0;a--)if(s[a].container.isConnected){n=s[a].spans;break}const i=n.polite;i.textContent="",i.textContent=e,setTimeout(()=>{i.textContent===e&&(i.textContent="");},3e3);};

    function PopubBlockLayerTemplate() {
        return (jsx("div", { class: "ui5-block-layer", onKeyDown: this._preventBlockLayerFocus, onMouseDown: this._preventBlockLayerFocus }));
    }

    function PopupTemplate(hooks) {
        return (jsxs(Fragment, { children: [PopubBlockLayerTemplate.call(this), jsxs("section", { "root-element": true, style: this.styles.root, class: this.classes.root, role: this._role, "aria-describedby": this.ariaDescribedByIds, "aria-modal": this._ariaModal, "aria-label": this._ariaLabel, "aria-labelledby": this._ariaLabelledBy, onKeyDown: this._onkeydown, onFocusOut: this._onfocusout, onMouseUp: this._onmouseup, onMouseDown: this._onmousedown, children: [jsx("span", { class: "first-fe", "data-ui5-focus-trap": true, role: "none", tabIndex: 0, onFocusIn: this.forwardToLast }), (hooks?.beforeContent || beforeContent$1).call(this), jsx("div", { style: this.styles.content, class: this.classes.content, role: this._contentRole, "aria-label": this._contentAriaLabel, onScroll: this._scroll, part: "content", children: jsx("slot", {}) }), this.ariaDescriptionText &&
                            jsx("span", { id: "accessibleDescription", class: "ui5-hidden-text", children: this.ariaDescriptionText }), (hooks?.afterContent || afterContent$1).call(this), jsx("span", { class: "last-fe", "data-ui5-focus-trap": true, role: "none", tabIndex: 0, onFocusIn: this.forwardToFirst })] })] }));
    }
    function beforeContent$1() { }
    function afterContent$1() { }

    /**
     * Popup accessible roles.
     * @public
     */
    var PopupAccessibleRole;
    (function (PopupAccessibleRole) {
        /**
         * Represents no ARIA role.
         * @public
         */
        PopupAccessibleRole["None"] = "None";
        /**
         * Represents the ARIA role "dialog".
         * @public
         */
        PopupAccessibleRole["Dialog"] = "Dialog";
        /**
         * Represents the ARIA role "alertdialog".
         * @public
         */
        PopupAccessibleRole["AlertDialog"] = "AlertDialog";
    })(PopupAccessibleRole || (PopupAccessibleRole = {}));
    var PopupAccessibleRole$1 = PopupAccessibleRole;

    const t="handledByControl",a=(e,n=t)=>!!e[`_sapui_${n}`];

    const OpenedPopupsRegistry = webcomponentsBase.m$2("OpenedPopupsRegistry", { openedRegistry: [] });
    const openUI5Support = webcomponentsBase.n$2("OpenUI5Support");
    function registerPopupWithOpenUI5Support(popupInfo) {
        openUI5Support?.addOpenedPopup(popupInfo);
    }
    function unregisterPopupWithOpenUI5Support(popup) {
        openUI5Support?.removeOpenedPopup(popup);
    }
    const addOpenedPopup = (instance, parentPopovers = []) => {
        if (!OpenedPopupsRegistry.openedRegistry.some(popup => popup.instance === instance)) {
            OpenedPopupsRegistry.openedRegistry.push({
                instance,
                parentPopovers,
            });
            registerPopupWithOpenUI5Support({
                type: "WebComponent",
                instance,
            });
        }
        _updateTopModalPopup();
        if (OpenedPopupsRegistry.openedRegistry.length === 1) {
            attachGlobalListener();
        }
    };
    const removeOpenedPopup = (instance) => {
        OpenedPopupsRegistry.openedRegistry = OpenedPopupsRegistry.openedRegistry.filter(el => {
            return el.instance !== instance;
        });
        unregisterPopupWithOpenUI5Support(instance);
        _updateTopModalPopup();
        if (!OpenedPopupsRegistry.openedRegistry.length) {
            detachGlobalListener();
        }
    };
    const getOpenedPopups = () => {
        return [...OpenedPopupsRegistry.openedRegistry];
    };
    const _keydownListener = (event) => {
        if (!OpenedPopupsRegistry.openedRegistry.length) {
            return;
        }
        if (webcomponentsBase.m$1(event) && !a(event)) {
            const topmostPopup = OpenedPopupsRegistry.openedRegistry[OpenedPopupsRegistry.openedRegistry.length - 1].instance;
            if (openUI5Support && topmostPopup !== openUI5Support.getTopmostPopup()) {
                return;
            }
            event.stopImmediatePropagation();
            topmostPopup.closePopup(true);
        }
    };
    const attachGlobalListener = () => {
        document.addEventListener("keydown", _keydownListener);
    };
    const detachGlobalListener = () => {
        document.removeEventListener("keydown", _keydownListener);
    };
    const _updateTopModalPopup = () => {
        let popup;
        let hasModal = false;
        for (let i = OpenedPopupsRegistry.openedRegistry.length - 1; i >= 0; i--) {
            popup = OpenedPopupsRegistry.openedRegistry[i].instance;
            if (!hasModal && popup.isModal) {
                popup.isTopModalPopup = true;
                hasModal = true;
            }
            else {
                popup.isTopModalPopup = false;
            }
        }
    };

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var popupStlyes = `:host{min-width:1px;overflow:visible;border:none;inset:unset;margin:0;padding:0}:host(:focus-visible){outline:none}:host(.ui5-popup-opening){opacity:.1}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var popupBlockLayerStyles = `.ui5-block-layer{position:fixed;z-index:-1;display:none;inset:-500px;outline:none;pointer-events:all}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var globalStyles = `.ui5-popup-scroll-blocker{overflow:hidden}
`;

    var __decorate$3 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Popup_1;
    const createBlockingStyle = () => {
        webcomponentsBase.R(globalStyles, "data-ui5-popup-scroll-blocker");
    };
    createBlockingStyle();
    const pageScrollingBlockers = new Set();
    /**
     * @class
     * ### Overview
     * Base class for all popup Web Components.
     *
     * If you need to create your own popup-like custom UI5 Web Components.
     *
     * 1. The Popup class handles modality:
     *  - The "isModal" getter can be overridden by derivatives to provide their own conditions when they are modal or not
     *  - Derivatives may call the "blockPageScrolling" and "unblockPageScrolling" static methods to temporarily remove scrollbars on the html element
     *  - Derivatives may call the "openPopup" and "closePopup" methods which handle focus, manage the popup registry and for modal popups, manage the blocking layer
     *
     *  2. Provides blocking layer (relevant for modal popups only):
     *   - Controlled by the "open" and "close" methods
     *
     * 3. The Popup class "traps" focus:
     *  - Derivatives may call the "applyInitialFocus" method (usually when opening, to transfer focus inside the popup)
     *
     * 4. The template of this component exposes two inline partials you can override in derivatives:
     *  - beforeContent (upper part of the box, useful for header/title/close button)
     *  - afterContent (lower part, useful for footer/action buttons)
     * @constructor
     * @extends UI5Element
     * @public
     */
    let Popup = Popup_1 = class Popup extends webcomponentsBase.b {
        constructor() {
            super();
            /**
             * Defines if the focus should be returned to the previously focused element,
             * when the popup closes.
             * @default false
             * @public
             * @since 1.0.0
            */
            this.preventFocusRestore = false;
            /**
             * Allows setting a custom role.
             * @default "Dialog"
             * @public
             * @since 1.10.0
             */
            this.accessibleRole = "Dialog";
            /**
             * Indicates whether initial focus should be prevented.
             * @public
             * @default false
             * @since 2.0.0
             */
            this.preventInitialFocus = false;
            /**
             * Indicates if the element is the top modal popup
             *
             * This property is calculated automatically
             * @private
             * @default false
             */
            this.isTopModalPopup = false;
            /**
             * @private
             */
            this.onPhone = false;
            /**
             * @private
             */
            this.onDesktop = false;
            this._opened = false;
            this._open = false;
            this._resizeHandlerRegistered = false;
            this._resizeHandler = this._resize.bind(this);
            this._getRealDomRef = () => {
                return this.shadowRoot.querySelector("[root-element]");
            };
        }
        onBeforeRendering() {
            this.onPhone = webcomponentsBase.d$1();
            this.onDesktop = webcomponentsBase.f$1();
        }
        onAfterRendering() {
            webcomponentsBase.w().then(() => {
                this._updateMediaRange();
            });
            if (this.open) {
                this._registerResizeHandler();
            }
            else {
                this._deregisterResizeHandler();
            }
        }
        onEnterDOM() {
            this.setAttribute("popover", "manual");
            if (webcomponentsBase.f$1()) {
                this.setAttribute("desktop", "");
            }
            this.tabIndex = -1;
            this.handleOpenOnEnterDOM();
            this.setAttribute("data-sap-ui-fastnavgroup-container", "true");
            y(this, this._updateAssociatedLabelsTexts.bind(this));
        }
        handleOpenOnEnterDOM() {
            if (this.open) {
                this.showPopover();
                this.openPopup();
            }
        }
        onExitDOM() {
            if (this._opened) {
                Popup_1.unblockPageScrolling(this);
                this._removeOpenedPopup();
            }
            this._deregisterResizeHandler();
            this._detachBrowserEvents();
            this._deregisterInvisibleMessageRegion();
            T$1(this);
        }
        /**
         * Indicates if the element is open
         * @public
         * @default false
         * @since 1.2.0
         */
        set open(value) {
            if (this._open === value) {
                return;
            }
            this._open = value;
            if (value) {
                this.openPopup();
            }
            else {
                this.closePopup();
            }
        }
        get open() {
            return this._open;
        }
        async openPopup() {
            if (this._opened) {
                return;
            }
            const prevented = !this.fireDecoratorEvent("before-open");
            if (prevented) {
                this.open = false;
                return;
            }
            this._attachBrowserEvents();
            if (this.isModal) {
                Popup_1.blockPageScrolling(this);
            }
            this._focusedElementBeforeOpen = r$1();
            this._show();
            this._opened = true;
            if (this.getDomRef()) {
                this._updateMediaRange();
            }
            this._addOpenedPopup();
            this._registerInvisibleMessageRegion();
            this.classList.add("ui5-popup-opening");
            setTimeout(() => {
                this.classList.remove("ui5-popup-opening");
            }, 50);
            this.open = true;
            // initial focus, if focused element is statically created
            await this.applyInitialFocus();
            await webcomponentsBase.w();
            if (this.isConnected) {
                this.fireDecoratorEvent("open");
            }
        }
        _resize() {
            this._updateMediaRange();
        }
        /**
         * Prevents the user from interacting with the content under the block layer
         */
        _preventBlockLayerFocus(e) {
            e.preventDefault();
        }
        _attachBrowserEvents() {
        }
        _detachBrowserEvents() {
        }
        /**
         * Temporarily removes scrollbars from the html element
         * @protected
         */
        static blockPageScrolling(popup) {
            pageScrollingBlockers.add(popup);
            if (pageScrollingBlockers.size !== 1) {
                return;
            }
            document.documentElement.classList.add("ui5-popup-scroll-blocker");
        }
        /**
         * Restores scrollbars on the html element, if needed
         * @protected
         */
        static unblockPageScrolling(popup) {
            pageScrollingBlockers.delete(popup);
            if (pageScrollingBlockers.size !== 0) {
                return;
            }
            document.documentElement.classList.remove("ui5-popup-scroll-blocker");
        }
        _scroll(e) {
            this.fireDecoratorEvent("scroll", {
                scrollTop: e.target.scrollTop,
                targetRef: e.target,
            });
        }
        _onkeydown(e) {
            const isTabOutAttempt = e.target === this._root && webcomponentsBase.V(e);
            // if the popup is closed, focus is already moved, so Enter keydown may result in click on the newly focused element
            const isEnterOnClosedPopupChild = webcomponentsBase.b$1(e) && !this.open;
            if (isTabOutAttempt || isEnterOnClosedPopupChild) {
                e.preventDefault();
            }
        }
        _onfocusout(e) {
            // relatedTarget is the element, which will get focus. If no such element exists, focus the root.
            // This happens after the mouse is released in order to not interrupt text selection.
            if (!e.relatedTarget) {
                this._shouldFocusRoot = true;
            }
        }
        _onmousedown(e) {
            if (this.shadowRoot.contains(e.target)) {
                this._shouldFocusRoot = true;
            }
            else {
                this._shouldFocusRoot = false;
            }
        }
        _onmouseup() {
            if (this._shouldFocusRoot) {
                if (webcomponentsBase.g()) {
                    this._root.focus();
                }
                this._shouldFocusRoot = false;
            }
        }
        /**
         * Focus trapping
         * @private
         */
        async forwardToFirst() {
            const firstFocusable = await this._getFirstFocusableElement();
            if (firstFocusable) {
                firstFocusable.focus();
            }
            else {
                this._root.focus();
            }
        }
        /**
         * Focus trapping
         * @private
         */
        async forwardToLast() {
            const lastFocusable = await H(this);
            if (lastFocusable) {
                lastFocusable.focus();
            }
            else {
                this._root.focus();
            }
        }
        /**
         * Use this method to focus the element denoted by "initialFocus", if provided,
         * or the first focusable element otherwise.
         * @protected
         */
        async applyInitialFocus() {
            // Wait before reading "preventInitialFocus", so that properties applied
            // in the same tick as "open" (e.g. on initial mount in React) are respected.
            await this._waitForDomRef();
            if (!this.preventInitialFocus) {
                await this.applyFocus();
            }
        }
        /**
         * Focuses the element denoted by `initialFocus`, if provided,
         * or the first focusable element otherwise.
         * @public
         * @returns Promise that resolves when the focus is applied
         */
        async applyFocus() {
            await this._waitForDomRef();
            const elementWithAutoFocus = this.querySelector("[autofocus]");
            if (elementWithAutoFocus) {
                // If the "autofocus" is set on UI5Element, focus it manually.
                if ("isUI5Element" in elementWithAutoFocus) {
                    elementWithAutoFocus.focus();
                }
                // Otherwise, the browser will focus it automatically.
                return;
            }
            if (this.getRootNode() === this) {
                return;
            }
            let element;
            if (this.initialFocus) {
                element = this.getRootNode().getElementById(this.initialFocus)
                    || document.getElementById(this.initialFocus);
            }
            element = element || await this._getFirstFocusableElement() || this._root; // in case of no focusable content focus the root
            if (element) {
                if (element === this._root) {
                    element.tabIndex = -1;
                }
                element.focus();
            }
        }
        async _getFirstFocusableElement() {
            return b(this);
        }
        isFocusWithin() {
            return a$2(this._root);
        }
        _updateMediaRange() {
            this.mediaRange = webcomponentsBase.i$1.getCurrentRange(webcomponentsBase.i$1.RANGESETS.RANGE_4STEPS, this.getDomRef().offsetWidth);
        }
        _updateAssociatedLabelsTexts() {
            this._associatedDescriptionRefTexts = p$1(this);
        }
        /**
         * Adds the popup to the "opened popups registry"
         * @protected
         */
        _addOpenedPopup() {
            addOpenedPopup(this);
        }
        /**
         * Closes the popup.
         */
        closePopup(escPressed = false, preventRegistryUpdate = false, preventFocusRestore = false) {
            if (!this._opened) {
                return;
            }
            const prevented = !this.fireDecoratorEvent("before-close", { escPressed });
            if (prevented) {
                this.open = true;
                return;
            }
            this._opened = false;
            if (this.isModal) {
                Popup_1.unblockPageScrolling(this);
            }
            this.hide();
            this.open = false;
            this._detachBrowserEvents();
            this._deregisterInvisibleMessageRegion();
            if (!preventRegistryUpdate) {
                this._removeOpenedPopup();
            }
            if (!this.preventFocusRestore && !preventFocusRestore) {
                this.resetFocus();
            }
            this.fireDecoratorEvent("close");
        }
        /**
         * Removes the popup from the "opened popups registry"
         * @protected
         */
        _removeOpenedPopup() {
            removeOpenedPopup(this);
        }
        /**
         * Asks the InvisibleMessage to render its aria-live region inside the popup, so that announcements
         * made while the popup is open are read out.
         *
         * A screen reader scopes its accessibility tree to a modal popup (aria-modal="true"), so a body-level
         * aria-live region is silenced while the popup is open. Non-modal popups (e.g. a ComboBox dropdown) do
         * not cause this scoping, so their announcements are still heard from the default body-level region and
         * must not be routed into the popup subtree.
         * @protected
         */
        _registerInvisibleMessageRegion() {
            if (this.isModal && this._root) {
                u(this._root);
            }
        }
        /**
         * Asks the InvisibleMessage to stop rendering its aria-live region inside the popup, restoring
         * the default region.
         * @protected
         */
        _deregisterInvisibleMessageRegion() {
            if (this._root) {
                d(this._root);
            }
        }
        /**
         * Returns the focus to the previously focused element
         * @protected
         */
        resetFocus() {
            this._focusedElementBeforeOpen?.focus();
            this._focusedElementBeforeOpen = null;
        }
        /**
         * Sets "block" display to the popup. The property can be overriden by derivatives of Popup.
         * @protected
         */
        _show() {
            if (this.isConnected) {
                this.setAttribute("popover", "manual");
                this.showPopover();
            }
        }
        _registerResizeHandler() {
            if (!this._resizeHandlerRegistered) {
                webcomponentsBase.f$3.register(this, this._resizeHandler);
                this._resizeHandlerRegistered = true;
            }
        }
        _deregisterResizeHandler() {
            if (this._resizeHandlerRegistered) {
                webcomponentsBase.f$3.deregister(this, this._resizeHandler);
                this._resizeHandlerRegistered = false;
            }
        }
        /**
         * Sets "none" display to the popup
         * @protected
         */
        hide() {
            this.isConnected && this.hidePopover();
        }
        /**
         * Ensures ariaLabel is never null or empty string
         * @protected
         */
        get _ariaLabel() {
            return A(this);
        }
        get _accInfoAriaDescription() {
            return this.ariaDescriptionText || "";
        }
        get ariaDescriptionText() {
            return this._associatedDescriptionRefTexts || L$1(this);
        }
        get ariaDescriptionTextId() {
            return this.ariaDescriptionText ? "accessibleDescription" : "";
        }
        get ariaDescribedByIds() {
            return [
                this.ariaDescriptionTextId,
            ].filter(Boolean).join(" ");
        }
        get _root() {
            return this.shadowRoot.querySelector(".ui5-popup-root");
        }
        get _role() {
            return (this.accessibleRole === PopupAccessibleRole$1.None) ? undefined : n(this.accessibleRole);
        }
        get _contentRole() {
            return undefined;
        }
        get _contentAriaLabel() {
            return undefined;
        }
        get _ariaModal() {
            return this.accessibleRole === PopupAccessibleRole$1.None ? undefined : "true";
        }
        get contentDOM() {
            return this.shadowRoot.querySelector(".ui5-popup-content");
        }
        get footerDOM() {
            return this.shadowRoot.querySelector(".ui5-popup-footer-root");
        }
        get styles() {
            return {
                root: {},
                content: {},
            };
        }
        get classes() {
            return {
                root: {
                    "ui5-popup-root": true,
                },
                content: {
                    "ui5-popup-content": true,
                },
            };
        }
    };
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "initialFocus", void 0);
    __decorate$3([
        webcomponentsBase.s({ type: Boolean })
    ], Popup.prototype, "preventFocusRestore", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "accessibleName", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "accessibleNameRef", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "accessibleRole", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "accessibleDescription", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "accessibleDescriptionRef", void 0);
    __decorate$3([
        webcomponentsBase.s({ noAttribute: true })
    ], Popup.prototype, "_associatedDescriptionRefTexts", void 0);
    __decorate$3([
        webcomponentsBase.s()
    ], Popup.prototype, "mediaRange", void 0);
    __decorate$3([
        webcomponentsBase.s({ type: Boolean })
    ], Popup.prototype, "preventInitialFocus", void 0);
    __decorate$3([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], Popup.prototype, "isTopModalPopup", void 0);
    __decorate$3([
        webcomponentsBase.d({ type: HTMLElement, "default": true })
    ], Popup.prototype, "content", void 0);
    __decorate$3([
        webcomponentsBase.s({ type: Boolean })
    ], Popup.prototype, "onPhone", void 0);
    __decorate$3([
        webcomponentsBase.s({ type: Boolean })
    ], Popup.prototype, "onDesktop", void 0);
    __decorate$3([
        webcomponentsBase.s({ type: Boolean })
    ], Popup.prototype, "open", null);
    Popup = Popup_1 = __decorate$3([
        webcomponentsBase.m({
            renderer: y$1,
            styles: [popupStlyes, popupBlockLayerStyles],
            template: PopupTemplate,
        })
        /**
         * Fired before the component is opened. This event can be cancelled, which will prevent the popup from opening.
         * @public
         */
        ,
        l$4("before-open", {
            cancelable: true,
        })
        /**
         * Fired after the component is opened.
         * @public
         */
        ,
        l$4("open")
        /**
         * Fired before the component is closed. This event can be cancelled, which will prevent the popup from closing.
         * @public
         * @param {boolean} escPressed Indicates that `ESC` key has triggered the event.
         */
        ,
        l$4("before-close", {
            cancelable: true,
        })
        /**
         * Fired after the component is closed.
         * @public
         */
        ,
        l$4("close")
        /**
         * Fired whenever the popup content area is scrolled
         * @private
         */
        ,
        l$4("scroll", {
            bubbles: true,
        })
    ], Popup);
    var Popup$1 = Popup;

    /**
     * Popover placements.
     * @public
     */
    var PopoverPlacement;
    (function (PopoverPlacement) {
        /**
         * Popover will be placed at the start of the reference element.
         * @public
         */
        PopoverPlacement["Start"] = "Start";
        /**
         * Popover will be placed at the end of the reference element.
         * @public
         */
        PopoverPlacement["End"] = "End";
        /**
         * Popover will be placed at the top of the reference element.
         * @public
         */
        PopoverPlacement["Top"] = "Top";
        /**
         * Popover will be placed at the bottom of the reference element.
         * @public
         */
        PopoverPlacement["Bottom"] = "Bottom";
    })(PopoverPlacement || (PopoverPlacement = {}));
    var PopoverPlacement$1 = PopoverPlacement;

    /**
     * Popover vertical align types.
     * @public
     */
    var PopoverVerticalAlign;
    (function (PopoverVerticalAlign) {
        /**
         * @public
         */
        PopoverVerticalAlign["Center"] = "Center";
        /**
         * Popover will be placed at the top of the reference control.
         * @public
         */
        PopoverVerticalAlign["Top"] = "Top";
        /**
         * Popover will be placed at the bottom of the reference control.
         * @public
         */
        PopoverVerticalAlign["Bottom"] = "Bottom";
        /**
         * Popover will be streched
         * @public
         */
        PopoverVerticalAlign["Stretch"] = "Stretch";
    })(PopoverVerticalAlign || (PopoverVerticalAlign = {}));
    var PopoverVerticalAlign$1 = PopoverVerticalAlign;

    const e=t=>t.parentElement?t.parentElement:t.parentNode.host;

    let updateInterval;
    const intervalTimeout = 300;
    const openedRegistry = [];
    const repositionPopovers = () => {
        openedRegistry.forEach(popover => {
            popover.instance.reposition();
        });
    };
    const closePopoversIfLostFocus = () => {
        let activeElement = webcomponentsBase.t();
        if (activeElement.tagName === "IFRAME") {
            getRegistry().reverse().forEach(popup => {
                const popover = popup.instance;
                const opener = popover.getOpenerHTMLElement(popover.opener);
                while (activeElement) {
                    if (activeElement === opener) {
                        return;
                    }
                    activeElement = e(activeElement);
                }
                popover.closePopup(false, false, true);
            });
        }
    };
    const runUpdateInterval = () => {
        updateInterval = setInterval(() => {
            repositionPopovers();
            closePopoversIfLostFocus();
        }, intervalTimeout);
    };
    const stopUpdateInterval = () => {
        clearInterval(updateInterval);
    };
    const attachGlobalScrollHandler = () => {
        document.addEventListener("scroll", repositionPopovers, { capture: true });
    };
    const detachGlobalScrollHandler = () => {
        document.removeEventListener("scroll", repositionPopovers, { capture: true });
    };
    const attachScrollHandler = (popover) => {
        popover && popover.shadowRoot.addEventListener("scroll", repositionPopovers, { capture: true });
    };
    const detachScrollHandler = (popover) => {
        popover && popover.shadowRoot.removeEventListener("scroll", repositionPopovers, { capture: true });
    };
    const attachGlobalClickHandler = () => {
        document.addEventListener("mousedown", clickHandler, { capture: true });
    };
    const detachGlobalClickHandler = () => {
        document.removeEventListener("mousedown", clickHandler, { capture: true });
    };
    const clickHandler = (event) => {
        const openedPopups = getOpenedPopups();
        if (openedPopups.length === 0) {
            return;
        }
        const isTopPopupPopover = instanceOfPopover(openedPopups[openedPopups.length - 1].instance);
        if (!isTopPopupPopover) {
            return;
        }
        // loop all open popovers
        for (let i = openedPopups.length - 1; i !== -1; i--) {
            const popup = openedPopups[i].instance;
            if (!instanceOfPopover(popup)) {
                return;
            }
            // if popup is modal, opener is clicked, popup is dialog skip closing
            if (popup.isModal || popup.isOpenerClicked(event)) {
                return;
            }
            if (popup.isClicked(event)) {
                return;
            }
            popup.closePopup();
        }
    };
    const addOpenedPopover = (instance) => {
        const parentPopovers = getParentPopoversIfNested(instance);
        addOpenedPopup(instance, parentPopovers);
        openedRegistry.push({
            instance,
            parentPopovers,
        });
        attachScrollHandler(instance);
        if (openedRegistry.length === 1) {
            attachGlobalScrollHandler();
            attachGlobalClickHandler();
            runUpdateInterval();
        }
    };
    const removeOpenedPopover = (instance) => {
        const popoversToClose = [instance];
        for (let i = 0; i < openedRegistry.length; i++) {
            const indexOfCurrentInstance = openedRegistry[i].parentPopovers.indexOf(instance);
            if (openedRegistry[i].parentPopovers.length > 0 && indexOfCurrentInstance > -1) {
                popoversToClose.push(openedRegistry[i].instance);
            }
        }
        for (let i = popoversToClose.length - 1; i >= 0; i--) {
            for (let j = 0; j < openedRegistry.length; j++) {
                let indexOfItemToRemove = -1;
                if (popoversToClose[i] === openedRegistry[j].instance) {
                    indexOfItemToRemove = j;
                }
                if (indexOfItemToRemove >= 0) {
                    removeOpenedPopup(openedRegistry[indexOfItemToRemove].instance);
                    detachScrollHandler(openedRegistry[indexOfItemToRemove].instance);
                    const itemToClose = openedRegistry.splice(indexOfItemToRemove, 1);
                    itemToClose[0].instance.closePopup(false, true);
                }
            }
        }
        if (!openedRegistry.length) {
            detachGlobalScrollHandler();
            detachGlobalClickHandler();
            stopUpdateInterval();
        }
    };
    const getRegistry = () => {
        return openedRegistry;
    };
    const getParentPopoversIfNested = (instance) => {
        let currentElement = instance.parentNode;
        const parentPopovers = [];
        while (currentElement && currentElement.parentNode) {
            for (let i = 0; i < openedRegistry.length; i++) {
                if (currentElement === openedRegistry[i].instance) {
                    parentPopovers.push(currentElement);
                }
            }
            currentElement = currentElement.parentNode;
        }
        return parentPopovers;
    };

    var ResizeHandlePlacement;
    (function (ResizeHandlePlacement) {
        ResizeHandlePlacement["TopLeft"] = "TopLeft";
        ResizeHandlePlacement["TopRight"] = "TopRight";
        ResizeHandlePlacement["BottomLeft"] = "BottomLeft";
        ResizeHandlePlacement["BottomRight"] = "BottomRight";
    })(ResizeHandlePlacement || (ResizeHandlePlacement = {}));
    const STEP_SIZE = 16;
    /**
     * Manages resize functionality for Popover components
     * @private
     */
    class PopoverResize {
        constructor(popover) {
            this._resized = false;
            this._popover = popover;
            this._resizeMouseMoveHandler = this._onResizeMouseMove.bind(this);
            this._resizeMouseUpHandler = this._onResizeMouseUp.bind(this);
        }
        /**
         * Resets the resize state
         */
        reset() {
            if (!this._resized) {
                return;
            }
            this._resized = false;
            delete this._currentDeltaX;
            delete this._currentDeltaY;
            delete this._totalDeltaX;
            delete this._totalDeltaY;
        }
        /**
         * Returns whether the popover has been resized
         */
        get isResized() {
            return this._resized;
        }
        /*
         * Gets the corrected left position considering resize deltas
         */
        getCorrectedLeft(left) {
            if (this.isResized) {
                left -= this._currentDeltaX || 0;
            }
            return left;
        }
        /*
         * Gets the corrected top position considering resize deltas
         */
        getCorrectedTop(top) {
            if (this.isResized) {
                top -= this._currentDeltaY || 0;
            }
            return top;
        }
        setCorrectResizeHandleClass(allClasses) {
            switch (this.getResizeHandlePlacement()) {
                case ResizeHandlePlacement.BottomLeft:
                    allClasses.root["ui5-popover-resize-handle-bottom-left"] = true;
                    break;
                case ResizeHandlePlacement.BottomRight:
                    allClasses.root["ui5-popover-resize-handle-bottom-right"] = true;
                    break;
                case ResizeHandlePlacement.TopLeft:
                    allClasses.root["ui5-popover-resize-handle-top-left"] = true;
                    break;
                case ResizeHandlePlacement.TopRight:
                    allClasses.root["ui5-popover-resize-handle-top-right"] = true;
                    break;
            }
        }
        getResizeHandlePlacement() {
            const popover = this._popover;
            if (this._resized && popover.resizeHandlePlacement) {
                return popover.resizeHandlePlacement;
            }
            const opener = popover.getOpenerHTMLElement(popover.opener);
            if (!opener) {
                return undefined;
            }
            const offset = 2;
            const isRtl = popover.isRtl;
            const openerRect = opener.getBoundingClientRect();
            const popoverWrapperRect = popover.getBoundingClientRect();
            let openerCX = Math.floor(openerRect.x + openerRect.width / 2);
            const openerCY = Math.floor(openerRect.y + openerRect.height / 2);
            let popoverCX = Math.floor(popoverWrapperRect.x + popoverWrapperRect.width / 2);
            const popoverCY = Math.floor(popoverWrapperRect.y + popoverWrapperRect.height / 2);
            const verticalAlign = popover.verticalAlign;
            const actualHorizontalAlign = popover._actualHorizontalAlign;
            const isPopoverWidthBiggerThanOpener = popoverWrapperRect.width > openerRect.width;
            const isPopoverHeightBiggerThanOpener = popoverWrapperRect.height > openerRect.height;
            if (isRtl) {
                openerCX = -openerCX;
                popoverCX = -popoverCX;
            }
            switch (popover.getActualPlacement(openerRect)) {
                case PopoverActualPlacement.Left:
                    if (isPopoverHeightBiggerThanOpener) {
                        if (popoverCY > openerCY + offset) {
                            return ResizeHandlePlacement.BottomLeft;
                        }
                        return ResizeHandlePlacement.TopLeft;
                    }
                    if (verticalAlign === PopoverVerticalAlign$1.Top) {
                        return ResizeHandlePlacement.BottomLeft;
                    }
                    return ResizeHandlePlacement.TopLeft;
                case PopoverActualPlacement.Right:
                    if (isPopoverHeightBiggerThanOpener) {
                        if (popoverCY + offset < openerCY) {
                            return ResizeHandlePlacement.TopRight;
                        }
                        return ResizeHandlePlacement.BottomRight;
                    }
                    if (verticalAlign === PopoverVerticalAlign$1.Bottom) {
                        return ResizeHandlePlacement.TopRight;
                    }
                    return ResizeHandlePlacement.BottomRight;
                case PopoverActualPlacement.Bottom:
                    if (isPopoverWidthBiggerThanOpener) {
                        if (popoverCX + offset < openerCX) {
                            return isRtl ? ResizeHandlePlacement.BottomRight : ResizeHandlePlacement.BottomLeft;
                        }
                        return isRtl ? ResizeHandlePlacement.BottomLeft : ResizeHandlePlacement.BottomRight;
                    }
                    if (isRtl) {
                        if (actualHorizontalAlign === PopoverActualHorizontalAlign.Left) {
                            return ResizeHandlePlacement.BottomRight;
                        }
                        return ResizeHandlePlacement.BottomLeft;
                    }
                    if (actualHorizontalAlign === PopoverActualHorizontalAlign.Right) {
                        return ResizeHandlePlacement.BottomLeft;
                    }
                    return ResizeHandlePlacement.BottomRight;
                case PopoverActualPlacement.Top:
                default:
                    if (isPopoverWidthBiggerThanOpener) {
                        if (popoverCX + offset < openerCX) {
                            return isRtl ? ResizeHandlePlacement.TopRight : ResizeHandlePlacement.TopLeft;
                        }
                        return isRtl ? ResizeHandlePlacement.TopLeft : ResizeHandlePlacement.TopRight;
                    }
                    if (isRtl) {
                        if (actualHorizontalAlign === PopoverActualHorizontalAlign.Left) {
                            return ResizeHandlePlacement.TopRight;
                        }
                        return ResizeHandlePlacement.TopLeft;
                    }
                    if (actualHorizontalAlign === PopoverActualHorizontalAlign.Right) {
                        return ResizeHandlePlacement.TopLeft;
                    }
                    return ResizeHandlePlacement.TopRight;
            }
        }
        /**
         * Handles mouse down event on resize handle
         */
        onResizeMouseDown(e) {
            if (!this._popover.resizable) {
                return;
            }
            e.preventDefault();
            this._initialClientX = e.clientX;
            this._initialClientY = e.clientY;
            this._startResize();
            this._attachMouseResizeHandlers();
        }
        /**
         * Handles mouse move event during resize
         */
        _onResizeMouseMove(e) {
            const { clientX, clientY } = e;
            const deltaX = clientX - this._initialClientX;
            const deltaY = clientY - this._initialClientY;
            this._resize(deltaX, deltaY);
        }
        /**
         * Handles mouse up event after resize
         */
        _onResizeMouseUp() {
            delete this._initialClientX;
            delete this._initialClientY;
            delete this._initialBoundingRect;
            delete this._minWidth;
            delete this._minHeight;
            delete this._maxWidth;
            delete this._maxHeight;
            this._detachMouseResizeHandlers();
        }
        _startResize() {
            this._resized = true;
            this._initialBoundingRect = this._popover.getBoundingClientRect();
            this._totalDeltaX = this._currentDeltaX;
            this._totalDeltaY = this._currentDeltaY;
            const { minWidth, minHeight, maxWidth, maxHeight, } = window.getComputedStyle(this._popover);
            const domRefComputedStyle = window.getComputedStyle(this._popover);
            this._minWidth = Math.max(Number.parseFloat(minWidth), Number.parseFloat(domRefComputedStyle.minWidth));
            this._minHeight = Number.parseFloat(minHeight);
            const viewportMargin = this._popover._viewportMargin;
            const defaultMaxWidth = window.innerWidth - 2 * viewportMargin;
            const defaultMaxHeight = window.innerHeight - 2 * viewportMargin;
            const computedMaxWidth = maxWidth !== "none" ? Number.parseFloat(maxWidth) : Infinity;
            const computedMaxHeight = maxHeight !== "none" ? Number.parseFloat(maxHeight) : Infinity;
            this._maxWidth = computedMaxWidth < defaultMaxWidth ? computedMaxWidth : Infinity;
            this._maxHeight = computedMaxHeight < defaultMaxHeight ? computedMaxHeight : Infinity;
        }
        onResizeKeyDown(e) {
            if (!this._popover.resizable || (!webcomponentsBase.O$1(e) && !webcomponentsBase.N(e) && !webcomponentsBase.h$1(e) && !webcomponentsBase.I(e))) {
                return;
            }
            e.preventDefault();
            this._startResize();
            let deltaX = 0;
            if (webcomponentsBase.I(e)) {
                deltaX = STEP_SIZE;
            }
            else if (webcomponentsBase.h$1(e)) {
                deltaX = -STEP_SIZE;
            }
            let deltaY = 0;
            if (webcomponentsBase.O$1(e)) {
                deltaY = -STEP_SIZE;
            }
            else if (webcomponentsBase.N(e)) {
                deltaY = STEP_SIZE;
            }
            this._resize(deltaX, deltaY);
        }
        _resize(deltaX, deltaY) {
            const popover = this._popover;
            const margin = popover._viewportMargin;
            const resizeHandlePlacement = this.getResizeHandlePlacement();
            const initialBoundingRect = this._initialBoundingRect;
            let newWidth, newHeight;
            // Determine if we're resizing from left or right edge
            const isResizingFromLeft = resizeHandlePlacement === ResizeHandlePlacement.TopLeft
                || resizeHandlePlacement === ResizeHandlePlacement.BottomLeft;
            const isResizingFromTop = resizeHandlePlacement === ResizeHandlePlacement.TopLeft
                || resizeHandlePlacement === ResizeHandlePlacement.TopRight;
            // Calculate width changes
            if (isResizingFromLeft) {
                // Resizing from left edge - width increases when moving left (negative delta)
                const maxWidthFromLeft = Math.min(initialBoundingRect.x + initialBoundingRect.width - margin, this._maxWidth);
                newWidth = m(initialBoundingRect.width - deltaX, this._minWidth, maxWidthFromLeft);
                // Adjust left position when resizing from left
                // Ensure the left edge respects the viewport margin and the right edge position
                const newLeft = m(initialBoundingRect.x + deltaX, margin, initialBoundingRect.x + initialBoundingRect.width - this._minWidth);
                // Recalculate width based on actual left position to stay within viewport with margin
                newWidth = Math.min(newWidth, initialBoundingRect.x + initialBoundingRect.width - newLeft);
                this._currentDeltaX = (initialBoundingRect.x - newLeft) / 2;
            }
            else {
                // Resizing from right edge - width increases when moving right (positive delta)
                const maxWidthFromRight = Math.min(window.innerWidth - initialBoundingRect.x - margin, this._maxWidth);
                newWidth = m(initialBoundingRect.width + deltaX, this._minWidth, maxWidthFromRight);
                this._currentDeltaX = (initialBoundingRect.width - newWidth) / 2;
            }
            // Calculate height changes
            if (isResizingFromTop) {
                // Resizing from top edge - height increases when moving up (negative delta)
                const maxHeightFromTop = Math.min(initialBoundingRect.y + initialBoundingRect.height - margin, this._maxHeight);
                newHeight = m(initialBoundingRect.height - deltaY, this._minHeight, maxHeightFromTop);
                // Adjust top position when resizing from top
                // Ensure the top edge respects the viewport margin and the bottom edge position
                const newTop = m(initialBoundingRect.y + deltaY, margin, initialBoundingRect.y + initialBoundingRect.height - this._minHeight);
                // Recalculate height based on actual top position to stay within viewport with margin
                newHeight = Math.min(newHeight, initialBoundingRect.y + initialBoundingRect.height - newTop);
                this._currentDeltaY = (initialBoundingRect.y - newTop) / 2;
            }
            else {
                // Resizing from bottom edge - height increases when moving down (positive delta)
                const maxHeightFromBottom = Math.min(window.innerHeight - initialBoundingRect.y - margin, this._maxHeight);
                newHeight = m(initialBoundingRect.height + deltaY, this._minHeight, maxHeightFromBottom);
                this._currentDeltaY = (initialBoundingRect.height - newHeight) / 2;
            }
            this._currentDeltaX += this._totalDeltaX || 0;
            this._currentDeltaY += this._totalDeltaY || 0;
            const placement = this._popover.calcPlacement(this._popover._openerRect, {
                width: newWidth,
                height: newHeight,
            });
            this._popover.arrowTranslateX = placement.arrow.x;
            this._popover.arrowTranslateY = placement.arrow.y;
            Object.assign(this._popover.style, {
                left: `${placement.left}px`,
                top: `${placement.top}px`,
                height: `${newHeight}px`,
                width: `${newWidth}px`,
            });
        }
        /**
         * Attaches mouse event handlers for resize
         */
        _attachMouseResizeHandlers() {
            window.addEventListener("mousemove", this._resizeMouseMoveHandler);
            window.addEventListener("mouseup", this._resizeMouseUpHandler);
        }
        /**
         * Detaches mouse event handlers for resize
         */
        _detachMouseResizeHandlers() {
            window.removeEventListener("mousemove", this._resizeMouseMoveHandler);
            window.removeEventListener("mouseup", this._resizeMouseUpHandler);
        }
    }

    const name$1 = "resize-corner";
    const pathData$1 = "M13 5v1c0 .25-.104.48-.313.688l-6 6C6.48 12.896 6.25 13 6 13H5l8-8Zm-5 8 5-5v1c0 .25-.104.48-.313.688l-3 3C9.48 12.896 9.25 13 9 13H8Zm5-2v1c0 .25-.104.48-.313.688-.208.208-.437.312-.687.312h-1l2-2Z";
    const ltr$1 = false;
    const viewBox$1 = "0 0 16 16";
    const collection$1 = "SAP-icons-v4";
    const packageName$1 = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name$1, { pathData: pathData$1, ltr: ltr$1, viewBox: viewBox$1, collection: collection$1, packageName: packageName$1 });

    const name = "resize-corner";
    const pathData = "M11.72 3.22a.75.75 0 1 1 1.06 1.06l-8.5 8.5a.75.75 0 1 1-1.06-1.06l8.5-8.5Zm0 5a.75.75 0 1 1 1.06 1.06l-3.5 3.5a.75.75 0 1 1-1.06-1.06l3.5-3.5Z";
    const ltr = false;
    const viewBox = "0 0 16 16";
    const collection = "SAP-icons-v5";
    const packageName = "@ui5/webcomponents-icons";

    webcomponentsBase.y(name, { pathData, ltr, viewBox, collection, packageName });

    var resizeCorner = "resize-corner";

    /**
     * Different types of Title level.
     * @public
     */
    var TitleLevel;
    (function (TitleLevel) {
        /**
         * Renders `h1` tag.
         * @public
         */
        TitleLevel["H1"] = "H1";
        /**
         * Renders `h2` tag.
         * @public
         */
        TitleLevel["H2"] = "H2";
        /**
         * Renders `h3` tag.
         * @public
         */
        TitleLevel["H3"] = "H3";
        /**
         * Renders `h4` tag.
         * @public
         */
        TitleLevel["H4"] = "H4";
        /**
         * Renders `h5` tag.
         * @public
         */
        TitleLevel["H5"] = "H5";
        /**
         * Renders `h6` tag.
         * @public
         */
        TitleLevel["H6"] = "H6";
    })(TitleLevel || (TitleLevel = {}));
    var TitleLevel$1 = TitleLevel;

    function TitleTemplate() {
        return (jsx(Fragment, { children: title.call(this, this.level) }));
    }
    function title(titleLevel) {
        switch (titleLevel) {
            case "H1":
                return (jsx("h1", { class: "ui5-title-root", children: titleInner.call(this) }));
            case "H2":
                return (jsx("h2", { class: "ui5-title-root", children: titleInner.call(this) }));
            case "H3":
                return (jsx("h3", { class: "ui5-title-root", children: titleInner.call(this) }));
            case "H4":
                return (jsx("h4", { class: "ui5-title-root", children: titleInner.call(this) }));
            case "H5":
                return (jsx("h5", { class: "ui5-title-root", children: titleInner.call(this) }));
            case "H6":
                return (jsx("h6", { id: `${this._id}-inner`, class: "ui5-title-root", children: titleInner.call(this) }));
            default:
                return (jsx("h2", { class: "ui5-title-root", children: titleInner.call(this) }));
        }
    }
    function titleInner() {
        return (jsx("span", { id: `${this._id}-inner`, children: jsx("slot", {}) }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var titleCss = `:host(:not([hidden])){display:block;cursor:text}:host{max-width:100%;color:var(--sapGroup_TitleTextColor);font-size:var(--sapFontHeader5Size);font-family:var(--sapFontHeaderFamily);text-shadow:var(--sapContent_TextShadow)}.ui5-title-root{display:inline-block;position:relative;font-weight:400;font-size:inherit;box-sizing:border-box;overflow:hidden;text-overflow:ellipsis;max-width:100%;vertical-align:bottom;-webkit-margin-before:0;-webkit-margin-after:0;-webkit-margin-start:0;-webkit-margin-end:0;margin:0;cursor:inherit}:host{white-space:pre-line}:host([wrapping-type="None"]){white-space:nowrap}.ui5-title-root,:host ::slotted(*){white-space:inherit}::slotted(*){font-size:inherit;font-family:inherit;text-shadow:inherit}:host([size="H1"]){font-size:var(--sapFontHeader1Size)}:host([size="H2"]){font-size:var(--sapFontHeader2Size)}:host([size="H3"]){font-size:var(--sapFontHeader3Size)}:host([size="H4"]){font-size:var(--sapFontHeader4Size)}:host([size="H5"]){font-size:var(--sapFontHeader5Size)}:host([size="H6"]){font-size:var(--sapFontHeader6Size)}
`;

    var __decorate$2 = (this && this.__decorate) || function (decorators, target, key, desc) {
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
     * The `ui5-title` component is used to display titles inside a page.
     * It is a simple, large-sized text with explicit header/title semantics.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Title.js";`
     * @constructor
     * @extends UI5Element
     * @slot {Node[]} default - Defines the text of the component.
     * This component supports nesting a `Link` component inside.
     *
     * **Note:** Although this slot accepts HTML Elements, it is strongly recommended that you only use text in order to preserve the intended design.
     * @public
     */
    let Title = class Title extends webcomponentsBase.b {
        constructor() {
            super(...arguments);
            /**
             * Defines how the text of a component will be displayed when there is not enough space.
             *
             * **Note:** for option "Normal" the text will wrap and the words will not be broken based on hyphenation.
             * @default "Normal"
             * @public
             */
            this.wrappingType = "Normal";
            /**
             * Defines the component level.
             * Available options are: `"H6"` to `"H1"`.
             * This property does not influence the style of the component.
             * Use the property `size` for this purpose instead.
             * @default "H2"
             * @public
             */
            this.level = "H2";
            /**
             * Defines the visual appearance of the title.
             * Available options are: `"H6"` to `"H1"`.
             * @default "H5"
             * @public
             */
            this.size = "H5";
        }
        get h1() {
            return this.level === TitleLevel$1.H1;
        }
        get h2() {
            return this.level === TitleLevel$1.H2;
        }
        get h3() {
            return this.level === TitleLevel$1.H3;
        }
        get h4() {
            return this.level === TitleLevel$1.H4;
        }
        get h5() {
            return this.level === TitleLevel$1.H5;
        }
        get h6() {
            return this.level === TitleLevel$1.H6;
        }
    };
    __decorate$2([
        webcomponentsBase.s()
    ], Title.prototype, "wrappingType", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], Title.prototype, "level", void 0);
    __decorate$2([
        webcomponentsBase.s()
    ], Title.prototype, "size", void 0);
    Title = __decorate$2([
        webcomponentsBase.m({
            tag: "ui5-title",
            renderer: y$1,
            template: TitleTemplate,
            styles: titleCss,
        })
    ], Title);
    Title.define();
    var Title$1 = Title;

    function PopoverTemplate() {
        return PopupTemplate.call(this, {
            beforeContent,
            afterContent,
        });
    }
    function beforeContent() {
        return (jsxs(Fragment, { children: [jsx("span", { class: "ui5-popover-arrow", style: this.styles.arrow }), this._displayHeader &&
                    jsx("header", { class: "ui5-popup-header-root", id: "ui5-popup-header", part: "header", children: this.header.length ?
                            jsx("slot", { name: "header" })
                            :
                                jsx(Title$1, { level: "H1", class: "ui5-popup-header-text", children: this.headerText }) })] }));
    }
    function afterContent() {
        return (jsxs(Fragment, { children: [this._displayFooter && !!this.footer.length &&
                    jsx("footer", { class: "ui5-popup-footer-root", part: "footer", children: jsx("slot", { name: "footer" }) }), this._showResizeHandle &&
                    jsx("div", { class: "ui5-popover-resize-handle", onMouseDown: this._onResizeMouseDown, title: this._resizeHandleTooltip, children: jsx(Icon$1, { name: resizeCorner }) }), this._showResizeHandle &&
                    jsxs(Fragment, { children: [jsx("span", { id: `${this._id}-keyboardResizeHandle`, class: "ui5-popover-keyboard-resize-handle ui5-hidden-text", tabIndex: 0, role: "img", "aria-label": this._resizeHandleAriaLabel, "aria-roledescription": this._resizeHandleAriaRoleDescription, "aria-describedby": this._resizeHandleAriaDescribedBy, onKeyDown: this._onResizeKeyDown }), this._resizeHandleAriaDescribedByText &&
                                jsx("span", { id: `${this._id}-resizeDescr`, "aria-hidden": "true", class: "ui5-hidden-text", children: this._resizeHandleAriaDescribedByText })] })] }));
    }

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var PopupsCommonCss = `.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}:host{position:fixed;background:var(--sapGroup_ContentBackground);border-radius:var(--_ui5_popup_border_radius);min-height:2rem;box-sizing:border-box}:host([open]){display:flex}.ui5-popup-root{background:inherit;border-radius:inherit;width:100%;box-sizing:border-box;display:flex;flex-direction:column;overflow:hidden;flex:1 1 auto;outline:none}.ui5-popup-root .ui5-popup-header-root{box-shadow:var(--_ui5_popup_header_shadow);border-bottom:var(--_ui5_popup_header_border)}.ui5-popup-content{color:var(--sapTextColor);flex:auto}.ui5-popup-content:focus{outline:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);outline-offset:calc(-1 * var(--sapContent_FocusWidth));border-radius:var(--_ui5_popup_border_radius)}.ui5-popup-footer-root{background:var(--sapPageFooter_Background);border-top:1px solid var(--sapPageFooter_BorderColor);color:var(--sapPageFooter_TextColor)}.ui5-popup-header-root,.ui5-popup-footer-root,:host([header-text]) .ui5-popup-header-text{margin:0;display:flex;justify-content:center;align-items:center}.ui5-popup-header-root .ui5-popup-header-text{font-weight:var(--sapFontHeaderFamily);font-size:var(--sapFontHeader5Size);color:var(--sapPageHeader_TextColor)}.ui5-popup-content{overflow:auto;box-sizing:border-box}:host([header-text]) .ui5-popup-header-text{min-height:var(--_ui5_popup_default_header_height);max-height:var(--_ui5_popup_default_header_height);line-height:var(--_ui5_popup_default_header_height);text-overflow:ellipsis;overflow:hidden;white-space:nowrap;max-width:100%;display:inline-flex;justify-content:var(--_ui5_popup_header_prop_header_text_alignment)}:host([header-text]) .ui5-popup-header-root{justify-content:var(--_ui5_popup_header_prop_header_text_alignment)}:host(:not([header-text])) .ui5-popup-header-text{display:none}:host([media-range="S"]) .ui5-popup-content{padding:1rem var(--_ui5_popup_content_padding_s)}:host([media-range="M"]) .ui5-popup-content,:host([media-range="L"]) .ui5-popup-content{padding:1rem var(--_ui5_popup_content_padding_m_l)}:host([media-range="XL"]) .ui5-popup-content{padding:1rem var(--_ui5_popup_content_padding_xl)}.ui5-popup-header-root{background:var(--sapPageHeader_Background)}:host([media-range="S"]) .ui5-popup-header-root,:host([media-range="S"]) .ui5-popup-footer-root{padding-left:var(--_ui5_popup_header_footer_padding_s);padding-right:var(--_ui5_popup_header_footer_padding_s)}:host([media-range="M"]) .ui5-popup-header-root,:host([media-range="L"]) .ui5-popup-header-root,:host([media-range="M"]) .ui5-popup-footer-root,:host([media-range="L"]) .ui5-popup-footer-root{padding-left:var(--_ui5_popup_header_footer_padding_m_l);padding-right:var(--_ui5_popup_header_footer_padding_m_l)}:host([media-range="XL"]) .ui5-popup-header-root,:host([media-range="XL"]) .ui5-popup-footer-root{padding-left:var(--_ui5_popup_header_footer_padding_xl);padding-right:var(--_ui5_popup_header_footer_padding_xl)}::slotted([slot="footer"]){height:var(--_ui5_popup_footer_height)}::slotted([slot="footer"][ui5-bar][design="Footer"]){border-top:none}::slotted([slot="header"][ui5-bar]){box-shadow:none}::slotted([slot="footer"][ui5-toolbar]){border:0}::slotted([slot="footer"][ui5-bar][design="Footer"]),::slotted([slot="header"][ui5-bar][design="Header"]){--_ui5_bar-start-container-padding-start: 0;--_ui5_bar-mid-container-padding-start-end: 0;--_ui5_bar-end-container-padding-end: 0}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var PopoverCss = `:host{min-width:6.25rem;box-shadow:var(--_ui5_popover_box_shadow);background-color:var(--_ui5_popover_background);max-width:calc(100vw - (100vw - 100%) - 2 * var(--_ui5_popup_viewport_margin))}:host([hide-arrow]){box-shadow:var(--_ui5_popover_no_arrow_box_shadow)}:host([actual-placement="Bottom"]) .ui5-popover-arrow{left:calc(50% - .5625rem);top:-.5rem;height:.5rem}:host([actual-placement="Bottom"]) .ui5-popover-arrow:after{margin:var(--_ui5_popover_upward_arrow_margin)}:host([actual-placement="Left"]) .ui5-popover-arrow{top:calc(50% - .5625rem);right:-.5625rem;width:.5625rem}:host([actual-placement="Left"]) .ui5-popover-arrow:after{margin:var(--_ui5_popover_right_arrow_margin)}:host([actual-placement="Top"]) .ui5-popover-arrow{left:calc(50% - .5625rem);height:.5625rem;top:100%}:host([actual-placement="Top"]) .ui5-popover-arrow:after{margin:var(--_ui5_popover_downward_arrow_margin)}:host(:not([actual-placement])) .ui5-popover-arrow,:host([actual-placement="Right"]) .ui5-popover-arrow{left:-.5625rem;top:calc(50% - .5625rem);width:.5625rem;height:1rem}:host(:not([actual-placement])) .ui5-popover-arrow:after,:host([actual-placement="Right"]) .ui5-popover-arrow:after{margin:var(--_ui5_popover_left_arrow_margin)}:host([hide-arrow]) .ui5-popover-arrow{display:none}.ui5-popover-arrow{pointer-events:none;display:block;width:1rem;height:1rem;position:absolute;overflow:hidden}.ui5-popover-arrow:after{content:"";display:block;width:.7rem;height:.7rem;background-color:var(--_ui5_popover_background);box-shadow:var(--_ui5_popover_box_shadow);transform:rotate(-45deg)}:host([modal])::backdrop{background-color:var(--_ui5_popup_block_layer_background);opacity:var(--_ui5_popup_block_layer_opacity)}:host([modal]) .ui5-block-layer{display:block}.ui5-popover-resize-handle{position:absolute;width:var(--_ui5_popover_resize_handle_size);height:var(--_ui5_popover_resize_handle_size);border-radius:50%;z-index:1}.ui5-popover-resize-handle [ui5-icon]{position:absolute;width:var(--_ui5_popover_resize_handle_icon_size);height:var(--_ui5_popover_resize_handle_icon_size);cursor:inherit;color:var(--sapButton_Lite_TextColor);--rotAngle: 0;--scaleX: 1;transform:rotate(var(--rotAngle)) scaleX(var(--scaleX))}.ui5-popover-rtl .ui5-popover-resize-handle [ui5-icon]{--scaleX: -1}.ui5-popover-resize-handle-top-right .ui5-popover-resize-handle{top:var(--_ui5_popover_resize_handle_offset);right:var(--_ui5_popover_resize_handle_offset);cursor:ne-resize}.ui5-popover-resize-handle-top-right .ui5-popover-resize-handle [ui5-icon]{bottom:0;left:0;--rotAngle: 270deg}.ui5-popover-resize-handle-top-left .ui5-popover-resize-handle{top:var(--_ui5_popover_resize_handle_offset);left:var(--_ui5_popover_resize_handle_offset);cursor:nw-resize}.ui5-popover-resize-handle-top-left .ui5-popover-resize-handle [ui5-icon]{bottom:0;right:0;--rotAngle: 180deg}.ui5-popover-resize-handle-bottom-left .ui5-popover-resize-handle{bottom:var(--_ui5_popover_resize_handle_offset);left:var(--_ui5_popover_resize_handle_offset);cursor:sw-resize}.ui5-popover-resize-handle-bottom-left .ui5-popover-resize-handle [ui5-icon]{top:0;right:0;--rotAngle: 90deg}.ui5-popover-resize-handle-bottom-right .ui5-popover-resize-handle{bottom:var(--_ui5_popover_resize_handle_offset);right:var(--_ui5_popover_resize_handle_offset);cursor:se-resize}.ui5-popover-resize-handle-bottom-right .ui5-popover-resize-handle [ui5-icon]{top:0;left:0}.ui5-popover-resizing,.ui5-popover-resizing *{user-select:none!important}.ui5-popover-keyboard-resize-handle:focus{outline:none}.ui5-popover-root:has(.ui5-popover-keyboard-resize-handle:focus):before{content:"";position:absolute;inset:var(--_ui5_popover_focus_outline_offset);border:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);border-radius:var(--sapElement_BorderCornerRadius);pointer-events:none;z-index:5}.ui5-popover-resize-handle-bottom-right:has(.ui5-popover-keyboard-resize-handle:focus):before{border-bottom-right-radius:var(--_ui5_popover_keyboard_resize_handle_corner_radius_focused)}.ui5-popover-resize-handle-bottom-left:has(.ui5-popover-keyboard-resize-handle:focus):before{border-bottom-left-radius:var(--_ui5_popover_keyboard_resize_handle_corner_radius_focused)}.ui5-popover-resize-handle-top-right:has(.ui5-popover-keyboard-resize-handle:focus):before{border-top-right-radius:var(--_ui5_popover_keyboard_resize_handle_corner_radius_focused)}.ui5-popover-resize-handle-top-left:has(.ui5-popover-keyboard-resize-handle:focus):before{border-top-left-radius:var(--_ui5_popover_keyboard_resize_handle_corner_radius_focused)}
`;

    var __decorate$1 = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Popover_1;
    const ARROW_SIZE = 8;
    var PopoverActualHorizontalAlign;
    (function (PopoverActualHorizontalAlign) {
        PopoverActualHorizontalAlign["Center"] = "Center";
        PopoverActualHorizontalAlign["Left"] = "Left";
        PopoverActualHorizontalAlign["Right"] = "Right";
        PopoverActualHorizontalAlign["Stretch"] = "Stretch";
    })(PopoverActualHorizontalAlign || (PopoverActualHorizontalAlign = {}));
    var PopoverActualPlacement;
    (function (PopoverActualPlacement) {
        PopoverActualPlacement["Left"] = "Left";
        PopoverActualPlacement["Right"] = "Right";
        PopoverActualPlacement["Top"] = "Top";
        PopoverActualPlacement["Bottom"] = "Bottom";
    })(PopoverActualPlacement || (PopoverActualPlacement = {}));
    /**
     * @class
     *
     * ### Overview
     *
     * The `ui5-popover` component displays additional information for an object
     * in a compact way and without leaving the page.
     * The Popover can contain various UI elements, such as fields, tables, images, and charts.
     * It can also include actions in the footer.
     *
     * ### Structure
     *
     * The popover has three main areas:
     *
     * - Header (optional)
     * - Content
     * - Footer (optional)
     *
     * **Note:** The `ui5-popover` is closed when the user clicks
     * or taps outside the popover
     * or selects an action within the popover. You can prevent this with the
     * `modal` property.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Popover.js";`
     *
     * @constructor
     * @extends Popup
     * @since 1.0.0
     * @public
     * @csspart header - Used to style the header of the component
     * @csspart content - Used to style the content of the component
     * @csspart footer - Used to style the footer of the component
     */
    let Popover = Popover_1 = class Popover extends Popup$1 {
        static get VIEWPORT_MARGIN() {
            return 10; // px
        }
        constructor() {
            super();
            /**
             * Determines on which side the component is placed at.
             * @default "End"
             * @public
             */
            this.placement = "End";
            /**
             * Determines the horizontal alignment of the component.
             * @default "Center"
             * @public
             */
            this.horizontalAlign = "Center";
            /**
             * Determines the vertical alignment of the component.
             * @default "Center"
             * @public
             */
            this.verticalAlign = "Center";
            /**
             * Defines whether the component should close when
             * clicking/tapping outside the popover.
             * If enabled, it blocks any interaction with the background.
             * @default false
             * @public
             */
            this.modal = false;
            /**
             * Determines whether the component arrow is hidden.
             * @default false
             * @public
             * @since 1.0.0
             */
            this.hideArrow = false;
            /**
             * Determines if there is no enough space, the component can be placed
             * over the target.
             * @default false
             * @public
             */
            this.allowTargetOverlap = false;
            /**
             * Determines whether the component is resizable.
             * **Note:** This property is effective only on desktop devices.
             * @default false
             * @public
             * @since 2.19.0
             */
            this.resizable = false;
            /**
             * Sets the X translation of the arrow
             * @private
             */
            this.arrowTranslateX = 0;
            /**
             * Sets the Y translation of the arrow
             * @private
             */
            this.arrowTranslateY = 0;
            /**
             * Returns the calculated placement depending on the free space
             * @private
             */
            this.actualPlacement = "Right";
            // for instance checks
            this.isPopover = true;
            this._popoverResize = new PopoverResize(this);
        }
        /**
         * Defines the ID or DOM Reference of the element at which the popover is shown.
         * When using this attribute in a declarative way, you must only use the `id` (as a string) of the element at which you want to show the popover.
         * You can only set the `opener` attribute to a DOM Reference when using JavaScript.
         * @public
         * @default undefined
         * @since 1.2.0
         */
        set opener(value) {
            if (this._opener === value) {
                return;
            }
            this._opener = value;
            if (value && this.open) {
                this.openPopup();
            }
        }
        get opener() {
            return this._opener;
        }
        async openPopup() {
            if (this._opened) {
                return;
            }
            const opener = this.getOpenerHTMLElement(this.opener);
            if (!opener) {
                return;
            }
            if (!opener || this.isOpenerOutsideViewport(opener.getBoundingClientRect())) {
                await webcomponentsBase.w();
                this.open = false;
                this.fireDecoratorEvent("close");
                return;
            }
            this._initialWidth = this.style.width;
            this._initialHeight = this.style.height;
            this._openerRect = opener.getBoundingClientRect();
            this._observeOpenerVisibility();
            await super.openPopup();
        }
        closePopup(escPressed = false, preventRegistryUpdate = false, preventFocusRestore = false) {
            this._unobserveOpenerVisibility();
            Object.assign(this.style, {
                width: this._initialWidth,
                height: this._initialHeight,
            });
            this._popoverResize.reset();
            delete this._resizeHandlePlacement;
            super.closePopup(escPressed, preventRegistryUpdate, preventFocusRestore);
        }
        isOpenerClicked(e) {
            const target = e.target;
            const opener = this.getOpenerHTMLElement(this.opener);
            if (!opener) {
                return false;
            }
            if (target === opener) {
                return true;
            }
            if (this._isUI5AbstractElement(target) && target.getFocusDomRef() === opener) {
                return true;
            }
            return e.composedPath().indexOf(opener) > -1;
        }
        isClicked(e) {
            if (this._showResizeHandle) {
                const resizeHandle = this.shadowRoot.querySelector(".ui5-popover-resize-handle");
                if (resizeHandle === e.composedPath()[0]) {
                    return true;
                }
            }
            return f(e, this.getBoundingClientRect());
        }
        /**
         * Override for the _addOpenedPopup hook, which would otherwise just call addOpenedPopup(this)
         * @private
         */
        _addOpenedPopup() {
            addOpenedPopover(this);
        }
        /**
         * Override for the _removeOpenedPopup hook, which would otherwise just call removeOpenedPopup(this)
         * @private
         */
        _removeOpenedPopup() {
            removeOpenedPopover(this);
        }
        getOpenerHTMLElement(opener) {
            if (opener === undefined || opener === null) {
                return opener;
            }
            if (opener instanceof HTMLElement) {
                return this._isUI5AbstractElement(opener) ? opener.getFocusDomRef() : opener;
            }
            let rootNode = this.getRootNode();
            if (!rootNode) {
                return null;
            }
            if (rootNode === this) {
                rootNode = document;
            }
            let openerHTMLElement = rootNode.getElementById(opener);
            if (rootNode instanceof ShadowRoot && !openerHTMLElement) {
                openerHTMLElement = document.getElementById(opener);
            }
            if (openerHTMLElement) {
                return this._isUI5AbstractElement(openerHTMLElement) ? openerHTMLElement.getFocusDomRef() : openerHTMLElement;
            }
            return openerHTMLElement;
        }
        shouldCloseDueToOverflow(placement, openerRect) {
            const threshold = 32;
            const limits = {
                "Left": openerRect.right,
                "Right": openerRect.left,
                "Top": openerRect.top,
                "Bottom": openerRect.bottom,
            };
            const opener = this.getOpenerHTMLElement(this.opener);
            const closedPopupParent = i$1(opener);
            let overflowsBottom = false;
            let overflowsTop = false;
            if (closedPopupParent instanceof Popover_1) {
                const contentRect = closedPopupParent.getBoundingClientRect();
                overflowsBottom = openerRect.top > (contentRect.top + contentRect.height);
                overflowsTop = (openerRect.top + openerRect.height) < contentRect.top;
            }
            return (limits[placement] < 0 || (limits[placement] + threshold > closedPopupParent.innerHeight)) || overflowsBottom || overflowsTop;
        }
        shouldCloseDueToNoOpener(openerRect) {
            return openerRect.top === 0
                && openerRect.bottom === 0
                && openerRect.left === 0
                && openerRect.right === 0;
        }
        isOpenerOutsideViewport(openerRect) {
            return openerRect.bottom < 0
                || openerRect.top > window.innerHeight
                || openerRect.right < 0
                || openerRect.left > window.innerWidth;
        }
        /**
         * @override
         */
        _resize() {
            super._resize();
            if (this.open) {
                this.reposition();
            }
        }
        get _viewportMargin() {
            return Popover_1.VIEWPORT_MARGIN;
        }
        reposition() {
            this._show();
            if (this.resizable) {
                this._resizeHandlePlacement = this._popoverResize.getResizeHandlePlacement();
            }
        }
        async _show() {
            super._show();
            const opener = this.getOpenerHTMLElement(this.opener);
            if (!opener) {
                Object.assign(this.style, {
                    top: `0px`,
                    left: `0px`,
                });
                return;
            }
            if (opener && webcomponentsBase.y$1(opener) && !opener.getDomRef()) {
                return;
            }
            if (!this._opened) {
                this._showOutsideViewport();
            }
            const popoverSize = this.getPopoverSize();
            let placement;
            if (popoverSize.width === 0 || popoverSize.height === 0) {
                // size can not be determined properly at this point, popover will be shown with the next reposition
                return;
            }
            if (this.open) {
                // update opener rect if it was changed during the popover being opened
                this._openerRect = opener.getBoundingClientRect();
            }
            if (this._oldPlacement && this.shouldCloseDueToNoOpener(this._openerRect) && this.isFocusWithin()) {
                // reuse the old placement as the opener is not available,
                // but keep the popover open as the focus is within
                placement = this._oldPlacement;
            }
            else {
                placement = this.calcPlacement(this._openerRect, popoverSize);
            }
            if (this._preventRepositionAndClose || this.isOpenerOutsideViewport(this._openerRect)) {
                await this._waitForDomRef();
                return this.closePopup();
            }
            this._oldPlacement = placement;
            this.actualPlacement = placement.actualPlacement;
            let left = m(this._left, Popover_1.VIEWPORT_MARGIN, document.documentElement.clientWidth - popoverSize.width - Popover_1.VIEWPORT_MARGIN);
            if (this.actualPlacement === PopoverActualPlacement.Right) {
                left = Math.max(left, this._left);
            }
            let top = m(this._top, Popover_1.VIEWPORT_MARGIN, document.documentElement.clientHeight - popoverSize.height - Popover_1.VIEWPORT_MARGIN);
            if (this.actualPlacement === PopoverActualPlacement.Bottom) {
                top = Math.max(top, this._top);
            }
            this.arrowTranslateX = placement.arrow.x;
            this.arrowTranslateY = placement.arrow.y;
            top = this._adjustForIOSKeyboard(top);
            Object.assign(this.style, {
                top: `${top}px`,
                left: `${left}px`,
            });
            if (this._popoverResize.isResized) {
                return;
            }
            if (this.horizontalAlign === PopoverHorizontalAlign$1.Stretch && this._width) {
                this.style.width = this._width;
            }
            if (this.verticalAlign === PopoverVerticalAlign$1.Stretch && this._height) {
                this.style.height = this._height;
            }
        }
        /**
         * Adjust the desired top position to compensate for shift of the screen
         * caused by opened keyboard on iOS which affects all elements with position:fixed.
         * @private
         * @param top The target top in px.
         * @returns The adjusted top in px.
         */
        _adjustForIOSKeyboard(top) {
            if (!webcomponentsBase.w$1()) {
                return top;
            }
            const actualTop = Math.ceil(this.getBoundingClientRect().top);
            return top + (Number.parseInt(this.style.top || "0") - actualTop);
        }
        /**
         * Callback invoked when the opener element's intersection status changes.
         * Closes the popover when the opener is no longer visible.
         * @private
         */
        _onOpenerIntersection(entries) {
            if (this.open && !entries[0]?.isIntersecting) {
                this.closePopup();
            }
        }
        /**
         * Starts observing the opener element's visibility in the viewport.
         * @private
         */
        _observeOpenerVisibility() {
            this._unobserveOpenerVisibility();
            const opener = this.getOpenerHTMLElement(this.opener);
            if (!opener) {
                return;
            }
            this._openerIntersectionObserver = new IntersectionObserver(this._onOpenerIntersection.bind(this));
            this._openerIntersectionObserver.observe(opener);
        }
        /**
         * Stops observing the opener element and cleans up the IntersectionObserver instance.
         * @private
         */
        _unobserveOpenerVisibility() {
            if (this._openerIntersectionObserver) {
                this._openerIntersectionObserver.disconnect();
                this._openerIntersectionObserver = null;
            }
        }
        getPopoverSize(calcScrollHeight = false) {
            const rect = this.getBoundingClientRect();
            const width = rect.width;
            let height;
            const domRef = this.getDomRef();
            if (calcScrollHeight && domRef) {
                const header = domRef.querySelector(".ui5-popup-header-root");
                const content = domRef.querySelector(".ui5-popup-content");
                const footer = domRef.querySelector(".ui5-popup-footer-root");
                height = content?.scrollHeight || 0;
                height += header?.scrollHeight || 0;
                height += footer?.scrollHeight || 0;
            }
            else {
                height = rect.height;
            }
            return { width, height };
        }
        _showOutsideViewport() {
            Object.assign(this.style, {
                top: "-10000px",
                left: "-10000px",
            });
        }
        _isUI5AbstractElement(el) {
            return webcomponentsBase.y$1(el) && el.isUI5AbstractElement;
        }
        get arrowDOM() {
            return this.shadowRoot.querySelector(".ui5-popover-arrow");
        }
        /**
         * @protected
         */
        focusOpener() {
            this.getOpenerHTMLElement(this.opener)?.focus();
        }
        /**
         * @private
         */
        calcPlacement(targetRect, popoverSize) {
            let left = Popover_1.VIEWPORT_MARGIN;
            let top = 0;
            const allowTargetOverlap = this.allowTargetOverlap;
            const clientWidth = document.documentElement.clientWidth;
            const clientHeight = document.documentElement.clientHeight;
            let maxHeight = clientHeight;
            let maxWidth = clientWidth;
            const actualPlacement = this.getActualPlacement(targetRect);
            this._preventRepositionAndClose = this.shouldCloseDueToNoOpener(targetRect) || this.shouldCloseDueToOverflow(actualPlacement, targetRect);
            const isVertical = actualPlacement === PopoverActualPlacement.Top
                || actualPlacement === PopoverActualPlacement.Bottom;
            if (!this._popoverResize.isResized) {
                if (this.horizontalAlign === PopoverHorizontalAlign$1.Stretch && isVertical) {
                    popoverSize.width = targetRect.width;
                    this._width = `${targetRect.width}px`;
                }
                else if (this.verticalAlign === PopoverVerticalAlign$1.Stretch && !isVertical) {
                    popoverSize.height = targetRect.height;
                    this._height = `${targetRect.height}px`;
                }
            }
            const arrowOffset = this.hideArrow ? 0 : ARROW_SIZE;
            // calc popover positions
            switch (actualPlacement) {
                case PopoverActualPlacement.Top:
                    left = this.getVerticalLeft(targetRect, popoverSize);
                    top = Math.max(targetRect.top - popoverSize.height - arrowOffset, 0);
                    if (!allowTargetOverlap) {
                        maxHeight = targetRect.top - arrowOffset;
                    }
                    break;
                case PopoverActualPlacement.Bottom:
                    left = this.getVerticalLeft(targetRect, popoverSize);
                    top = targetRect.bottom + arrowOffset;
                    if (allowTargetOverlap) {
                        top = Math.max(Math.min(top, clientHeight - popoverSize.height), 0);
                    }
                    else {
                        maxHeight = clientHeight - targetRect.bottom - arrowOffset;
                    }
                    break;
                case PopoverActualPlacement.Left:
                    left = Math.max(targetRect.left - popoverSize.width - arrowOffset, 0);
                    top = this.getHorizontalTop(targetRect, popoverSize);
                    if (!allowTargetOverlap) {
                        maxWidth = targetRect.left - arrowOffset;
                    }
                    break;
                case PopoverActualPlacement.Right:
                    left = targetRect.left + targetRect.width + arrowOffset;
                    top = this.getHorizontalTop(targetRect, popoverSize);
                    if (allowTargetOverlap) {
                        left = Math.max(Math.min(left, clientWidth - popoverSize.width), 0);
                    }
                    else {
                        maxWidth = clientWidth - targetRect.right - arrowOffset;
                    }
                    break;
            }
            // correct popover positions
            if (isVertical) {
                if (popoverSize.width > clientWidth || left < Popover_1.VIEWPORT_MARGIN) {
                    left = Popover_1.VIEWPORT_MARGIN;
                }
                else if (left + popoverSize.width > clientWidth - Popover_1.VIEWPORT_MARGIN) {
                    left = clientWidth - Popover_1.VIEWPORT_MARGIN - popoverSize.width;
                }
            }
            else {
                if (popoverSize.height > clientHeight || top < Popover_1.VIEWPORT_MARGIN) { // eslint-disable-line
                    top = Popover_1.VIEWPORT_MARGIN;
                }
                else if (top + popoverSize.height > clientHeight - Popover_1.VIEWPORT_MARGIN) {
                    top = clientHeight - Popover_1.VIEWPORT_MARGIN - popoverSize.height;
                }
            }
            this._maxHeight = Math.round(maxHeight - Popover_1.VIEWPORT_MARGIN);
            this._maxWidth = Math.round(maxWidth - Popover_1.VIEWPORT_MARGIN);
            const borderRadius = Number.parseInt(window.getComputedStyle(this).getPropertyValue("border-radius"));
            const arrowPos = this.getArrowPosition(targetRect, popoverSize, left, top, isVertical, borderRadius);
            // Apply the RTL correction before the dead-band check so it is baked into `this._left`
            // once. Adding it after would re-apply it every reposition, causing the position to drift.
            left += this.getRTLCorrectionLeft();
            if (this._left === undefined || Math.abs(this._left - left) > 1.5) {
                this._left = Math.round(left);
            }
            if (this._top === undefined || Math.abs(this._top - top) > 1.5) {
                this._top = Math.round(top);
            }
            return {
                arrow: arrowPos,
                top: this._top,
                left: this._left,
                actualPlacement,
            };
        }
        get isVertical() {
            return this.placement === PopoverPlacement$1.Top || this.placement === PopoverPlacement$1.Bottom;
        }
        getRTLCorrectionLeft() {
            return parseFloat(window.getComputedStyle(this).left) - this.getBoundingClientRect().left;
        }
        /**
         * Calculates the position for the arrow.
         * @private
         * @param targetRect BoundingClientRect of the target element
         * @param popoverSize Width and height of the popover
         * @param left Left offset of the popover
         * @param top Top offset of the popover
         * @param isVertical If the popover is positioned vertically to the target element
         * @param borderRadius Value of the border-radius property
         * @returns  Arrow's coordinates
         */
        getArrowPosition(targetRect, popoverSize, left, top, isVertical, borderRadius) {
            const actualHorizontalAlign = this._actualHorizontalAlign;
            let arrowXCentered = actualHorizontalAlign === PopoverActualHorizontalAlign.Center || actualHorizontalAlign === PopoverActualHorizontalAlign.Stretch;
            if (actualHorizontalAlign === PopoverActualHorizontalAlign.Right && left <= targetRect.left) {
                arrowXCentered = true;
            }
            if (actualHorizontalAlign === PopoverActualHorizontalAlign.Left && left + popoverSize.width >= targetRect.left + targetRect.width) {
                arrowXCentered = true;
            }
            let arrowTranslateX = 0;
            if (isVertical && arrowXCentered) {
                arrowTranslateX = targetRect.left + targetRect.width / 2 - left - popoverSize.width / 2;
            }
            let arrowTranslateY = 0;
            if (!isVertical) {
                arrowTranslateY = targetRect.top + targetRect.height / 2 - top - popoverSize.height / 2;
            }
            // Restricts the arrow's translate value along each dimension,
            // so that the arrow does not clip over the popover's rounded borders.
            const safeRangeForArrowY = popoverSize.height / 2 - borderRadius - ARROW_SIZE / 2 - 2;
            arrowTranslateY = m(arrowTranslateY, -safeRangeForArrowY, safeRangeForArrowY);
            const safeRangeForArrowX = popoverSize.width / 2 - borderRadius - ARROW_SIZE / 2 - 2;
            arrowTranslateX = m(arrowTranslateX, -safeRangeForArrowX, safeRangeForArrowX);
            return {
                x: Math.round(arrowTranslateX),
                y: Math.round(arrowTranslateY),
            };
        }
        /**
         * Fallbacks to new placement, prioritizing `Left` and `Right` placements.
         * @private
         */
        fallbackPlacement(clientWidth, clientHeight, targetRect, popoverSize) {
            if (targetRect.left > popoverSize.width) {
                return PopoverActualPlacement.Left;
            }
            if (clientWidth - targetRect.right > targetRect.left) {
                return PopoverActualPlacement.Right;
            }
            if (clientHeight - targetRect.bottom > popoverSize.height) {
                return PopoverActualPlacement.Bottom;
            }
            if (clientHeight - targetRect.bottom < targetRect.top) {
                return PopoverActualPlacement.Top;
            }
        }
        getActualPlacement(targetRect) {
            const placement = this.placement;
            const popoverSize = this.getPopoverSize(!this.allowTargetOverlap);
            let actualPlacement = PopoverActualPlacement.Right;
            switch (placement) {
                case PopoverPlacement$1.Start:
                    actualPlacement = this.isRtl ? PopoverActualPlacement.Right : PopoverActualPlacement.Left;
                    break;
                case PopoverPlacement$1.End:
                    actualPlacement = this.isRtl ? PopoverActualPlacement.Left : PopoverActualPlacement.Right;
                    break;
                case PopoverPlacement$1.Top:
                    actualPlacement = PopoverActualPlacement.Top;
                    break;
                case PopoverPlacement$1.Bottom:
                    actualPlacement = PopoverActualPlacement.Bottom;
                    break;
            }
            const clientWidth = document.documentElement.clientWidth;
            let clientHeight = document.documentElement.clientHeight;
            let popoverHeight = popoverSize.height;
            if (this.isVertical) {
                popoverHeight += this.hideArrow ? 0 : ARROW_SIZE;
                clientHeight -= Popover_1.VIEWPORT_MARGIN;
            }
            switch (actualPlacement) {
                case PopoverActualPlacement.Top:
                    if (targetRect.top < popoverHeight
                        && targetRect.top < clientHeight - targetRect.bottom) {
                        actualPlacement = PopoverActualPlacement.Bottom;
                    }
                    break;
                case PopoverActualPlacement.Bottom:
                    if (clientHeight - targetRect.bottom < popoverHeight
                        && clientHeight - targetRect.bottom < targetRect.top) {
                        actualPlacement = PopoverActualPlacement.Top;
                    }
                    break;
                case PopoverActualPlacement.Left:
                    if (targetRect.left < popoverSize.width) {
                        actualPlacement = this.fallbackPlacement(clientWidth, clientHeight, targetRect, popoverSize) || actualPlacement;
                    }
                    break;
                case PopoverActualPlacement.Right:
                    if (clientWidth - targetRect.right < popoverSize.width) {
                        actualPlacement = this.fallbackPlacement(clientWidth, clientHeight, targetRect, popoverSize) || actualPlacement;
                    }
                    break;
            }
            return actualPlacement;
        }
        getVerticalLeft(targetRect, popoverSize) {
            const actualHorizontalAlign = this._actualHorizontalAlign;
            let left = Popover_1.VIEWPORT_MARGIN;
            switch (actualHorizontalAlign) {
                case PopoverActualHorizontalAlign.Center:
                case PopoverActualHorizontalAlign.Stretch:
                    left = targetRect.left - (popoverSize.width - targetRect.width) / 2;
                    left = this._popoverResize.getCorrectedLeft(left);
                    break;
                case PopoverActualHorizontalAlign.Left:
                    left = targetRect.left;
                    break;
                case PopoverActualHorizontalAlign.Right:
                    left = targetRect.right - popoverSize.width;
                    break;
            }
            return left;
        }
        getHorizontalTop(targetRect, popoverSize) {
            let top = 0;
            switch (this.verticalAlign) {
                case PopoverVerticalAlign$1.Center:
                case PopoverVerticalAlign$1.Stretch:
                    top = targetRect.top - (popoverSize.height - targetRect.height) / 2;
                    top = this._popoverResize.getCorrectedTop(top);
                    break;
                case PopoverVerticalAlign$1.Top:
                    top = targetRect.top;
                    break;
                case PopoverVerticalAlign$1.Bottom:
                    top = targetRect.bottom - popoverSize.height;
                    break;
            }
            return top;
        }
        get isModal() {
            return this.modal;
        }
        get _ariaLabelledBy() {
            if (!this._ariaLabel && this._displayHeader) {
                return "ui5-popup-header";
            }
            return undefined;
        }
        get styles() {
            return {
                ...super.styles,
                root: {
                    "max-height": this._maxHeight ? `${this._maxHeight}px` : "",
                    "max-width": this._maxWidth ? `${this._maxWidth}px` : "",
                },
                arrow: {
                    transform: `translate(${this.arrowTranslateX}px, ${this.arrowTranslateY}px)`,
                },
            };
        }
        get classes() {
            const allClasses = super.classes;
            allClasses.root["ui5-popover-root"] = true;
            allClasses.root["ui5-popover-rtl"] = this.isRtl;
            if (this.resizable) {
                this._popoverResize.setCorrectResizeHandleClass(allClasses);
            }
            return allClasses;
        }
        /**
         * Hook for descendants to hide header.
         */
        get _displayHeader() {
            return !!(this.header.length || this.headerText);
        }
        /**
         * Hook for descendants to hide footer.
         */
        get _displayFooter() {
            return true;
        }
        get isRtl() {
            return this.effectiveDir === "rtl";
        }
        get _actualHorizontalAlign() {
            switch (this.horizontalAlign) {
                case PopoverHorizontalAlign$1.Start:
                    return this.isRtl ? PopoverActualHorizontalAlign.Right : PopoverActualHorizontalAlign.Left;
                case PopoverHorizontalAlign$1.End:
                    return this.isRtl ? PopoverActualHorizontalAlign.Left : PopoverActualHorizontalAlign.Right;
                case PopoverHorizontalAlign$1.Stretch:
                    return PopoverActualHorizontalAlign.Stretch;
                case PopoverHorizontalAlign$1.Center:
                default:
                    return PopoverActualHorizontalAlign.Center;
            }
        }
        get _showResizeHandle() {
            return this.resizable && this.onDesktop;
        }
        get resizeHandlePlacement() {
            return this._resizeHandlePlacement;
        }
        get _resizeHandleAriaLabel() {
            return Popover_1.i18nBundle.getText(POPOVER_RESIZE_HANDLE_ARIA_LABEL);
        }
        get _resizeHandleAriaRoleDescription() {
            return Popover_1.i18nBundle.getText(POPOVER_HANDLE_ARIA_ROLEDESCRIPTION);
        }
        get _resizeHandleAriaDescribedBy() {
            return this._showResizeHandle ? `${this._id}-resizeDescr` : undefined;
        }
        get _resizeHandleAriaDescribedByText() {
            return this._showResizeHandle ? Popover_1.i18nBundle.getText(POPOVER_ARIA_DESCRIBEDBY_RESIZABLE) : undefined;
        }
        get _resizeHandleTooltip() {
            return this._showResizeHandle ? Popover_1.i18nBundle.getText(POPOVER_RESIZE_HANDLE_TOOLTIP) : undefined;
        }
        get _keyboardResizeHandle() {
            if (!this._showResizeHandle) {
                return null;
            }
            return this.shadowRoot.querySelector(`#${this._id}-keyboardResizeHandle`);
        }
        async forwardToLast() {
            const resizeHandle = this._keyboardResizeHandle;
            if (resizeHandle) {
                resizeHandle.focus();
                return;
            }
            await super.forwardToLast();
        }
        async _getFirstFocusableElement() {
            return await super._getFirstFocusableElement() || this._keyboardResizeHandle;
        }
        _onResizeKeyDown(e) {
            // Freeze handle placement on the first keyboard resize keypress so the
            // handle corner stays stable across presses. Without this, recalculating
            // from live DOM can flip placement when the popover center drifts past the
            // opener center, reversing the resize direction mid-session.
            if (!this._resizeHandlePlacement) {
                this._resizeHandlePlacement = this._popoverResize.getResizeHandlePlacement();
            }
            this._popoverResize.onResizeKeyDown(e);
        }
        _onResizeMouseDown(e) {
            this._resizeHandlePlacement = this._popoverResize.getResizeHandlePlacement();
            this._popoverResize.onResizeMouseDown(e);
        }
    };
    __decorate$1([
        webcomponentsBase.s()
    ], Popover.prototype, "headerText", void 0);
    __decorate$1([
        webcomponentsBase.s()
    ], Popover.prototype, "placement", void 0);
    __decorate$1([
        webcomponentsBase.s()
    ], Popover.prototype, "horizontalAlign", void 0);
    __decorate$1([
        webcomponentsBase.s()
    ], Popover.prototype, "verticalAlign", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Popover.prototype, "modal", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Popover.prototype, "hideArrow", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Popover.prototype, "allowTargetOverlap", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Boolean })
    ], Popover.prototype, "resizable", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Number, noAttribute: true })
    ], Popover.prototype, "arrowTranslateX", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Number, noAttribute: true })
    ], Popover.prototype, "arrowTranslateY", void 0);
    __decorate$1([
        webcomponentsBase.s()
    ], Popover.prototype, "actualPlacement", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Number, noAttribute: true })
    ], Popover.prototype, "_maxHeight", void 0);
    __decorate$1([
        webcomponentsBase.s({ type: Number, noAttribute: true })
    ], Popover.prototype, "_maxWidth", void 0);
    __decorate$1([
        webcomponentsBase.s({ noAttribute: true })
    ], Popover.prototype, "_resizeHandlePlacement", void 0);
    __decorate$1([
        webcomponentsBase.d()
    ], Popover.prototype, "header", void 0);
    __decorate$1([
        webcomponentsBase.d()
    ], Popover.prototype, "footer", void 0);
    __decorate$1([
        webcomponentsBase.s({ converter: e$1 })
    ], Popover.prototype, "opener", null);
    __decorate$1([
        i$2("@ui5/webcomponents")
    ], Popover, "i18nBundle", void 0);
    Popover = Popover_1 = __decorate$1([
        webcomponentsBase.m({
            tag: "ui5-popover",
            styles: [
                Popup$1.styles,
                PopupsCommonCss,
                PopoverCss,
            ],
            template: PopoverTemplate,
        })
    ], Popover);
    Popover.define();
    var Popover$1 = Popover;
    const instanceOfPopover = webcomponentsBase.r("isPopover");

    function InputPopoverTemplate(hooks) {
        const suggestionsList = hooks?.suggestionsList;
        const mobileHeader = hooks?.mobileHeader;
        return (jsxs(Fragment, { children: [this._effectiveShowSuggestions && this.Suggestions?.template.call(this, {
                    suggestionsList,
                    mobileHeader,
                    valueStateMessage,
                    valueStateMessageInputIcon
                }), this.hasValueStateMessage && (jsx(Popover$1, { preventInitialFocus: true, preventFocusRestore: true, hideArrow: true, accessibleRole: "None", class: "ui5-valuestatemessage-popover", placement: "Bottom", tabindex: -1, horizontalAlign: PopoverHorizontalAlign$1.Start, opener: this, open: this.valueStateOpen, onClose: this._handleValueStatePopoverAfterClose, children: jsxs("div", { slot: "header", class: this.classes.popoverValueState, children: [jsx(Icon$1, { class: "ui5-input-value-state-message-icon", name: valueStateMessageInputIcon.call(this) }), this.valueStateOpen && valueStateMessage.call(this)] }) }))] }));
    }
    function valueStateMessage() {
        return (jsx(Fragment, { children: this.shouldDisplayDefaultValueStateMessage ? this.valueStateText : jsx("slot", { name: "valueStateMessage" }) }));
    }
    function valueStateMessageInputIcon() {
        const iconPerValueState = {
            Negative: error,
            Critical: alert,
            Positive: sysEnter2,
            Information: information,
        };
        return this.valueState !== o$4.None ? iconPerValueState[this.valueState] : "";
    }

    function InputTemplate(hooks) {
        const suggestionsList = hooks?.suggestionsList;
        const mobileHeader = hooks?.mobileHeader;
        const preContent = hooks?.preContent || defaultPreContent;
        const postContent = hooks?.postContent || defaultPostContent;
        return (jsxs(Fragment, { children: [jsx("div", { class: "ui5-input-root ui5-input-focusable-element", part: "root", onFocusIn: this._onfocusin, onFocusOut: this._onfocusout, children: jsxs("div", { class: "ui5-input-content", children: [preContent.call(this), jsx("input", { id: "inner", part: "input", class: "ui5-input-inner", style: this.styles.innerInput, type: this.inputNativeType, "inner-input": true, "inner-input-with-icon": this.iconsCount > 0, disabled: this.disabled, readonly: this._readonly, value: this.value, required: this.required, placeholder: this._placeholder, maxlength: this.maxlength, role: this.accInfo.role, enterkeyhint: this.hint, "aria-controls": this.accInfo.ariaControls, "aria-invalid": this.accInfo.ariaInvalid, "aria-haspopup": this.accInfo.ariaHasPopup, "aria-describedby": this.accInfo.ariaDescribedBy, "aria-roledescription": this.accInfo.ariaRoledescription, "aria-autocomplete": this.accInfo.ariaAutoComplete, "aria-expanded": this.accInfo.ariaExpanded, "aria-label": this.accInfo.ariaLabel, "aria-required": this.required, autocomplete: "off", "data-sap-focus-ref": true, step: this.nativeInputAttributes.step, min: this.nativeInputAttributes.min, max: this.nativeInputAttributes.max, onInput: this._handleNativeInput, onChange: this._handleChange, onSelect: this._handleSelect, onKeyDown: this._onkeydown, onKeyUp: this._onkeyup, onClick: this._click, onFocusIn: this.innerFocusIn }), this._effectiveShowClearIcon &&
                                jsx("div", { tabindex: -1, class: "ui5-input-clear-icon-wrapper inputIcon", part: "clear-icon-wrapper", onClick: this._clear, onMouseDown: this._iconMouseDown, children: jsx(Icon$1, { part: "clear-icon", class: "ui5-input-clear-icon", name: decline, tabindex: -1, accessibleName: this.clearIconAccessibleName }) }), this.icon.length > 0 &&
                                jsx("div", { class: "ui5-input-icon-root", tabindex: -1, children: jsx("slot", { name: "icon" }) }), jsx("div", { class: "ui5-input-value-state-icon", children: this._valueStateInputIcon }), postContent.call(this), this._effectiveShowSuggestions &&
                                jsxs(Fragment, { children: [jsx("span", { id: "suggestionsText", class: "ui5-hidden-text", children: this.suggestionsText }), jsx("span", { id: "selectionText", class: "ui5-hidden-text", "aria-live": "polite", role: "status" }), jsx("span", { id: "suggestionsCount", class: "ui5-hidden-text", "aria-live": "polite", children: this.availableSuggestionsCount })] }), this.accInfo.ariaDescription &&
                                jsx("span", { id: "descr", class: "ui5-hidden-text", children: this.accInfo.ariaDescription }), this.accInfo.accessibleDescription &&
                                jsx("span", { id: "accessibleDescription", class: "ui5-hidden-text", children: this.accInfo.accessibleDescription }), this.linksInAriaValueStateHiddenText.length > 0 &&
                                jsx("span", { id: "hiddenText-value-state-link-shortcut", class: "ui5-hidden-text", children: this.valueStateLinksShortcutsTextAcc }), this.hasValueState &&
                                jsx("span", { id: "valueStateDesc", class: "ui5-hidden-text", children: this.ariaValueStateHiddenText })] }) }), InputPopoverTemplate.call(this, { suggestionsList, mobileHeader })] }));
    }
    function defaultPreContent() { }
    function defaultPostContent() { }

    const escapeReg = /[[\]{}()*+?.\\^$|]/g;
    const escapeRegExp = (str) => {
        return str.replace(escapeReg, "\\$&");
    };
    const StartsWithPerTerm = (value, items, propName) => {
        const reg = new RegExp(`(^|\\s)${escapeRegExp(value.toLowerCase())}.*`, "g");
        return items.filter(item => {
            const text = item[propName];
            reg.lastIndex = 0;
            return reg.test((text ?? "").toLowerCase());
        });
    };
    const StartsWith = (value, items, propName) => items.filter(item => (item[propName] || "").toLowerCase().startsWith(value.toLowerCase()));
    const Contains = (value, items, propName) => items.filter(item => (item[propName] || "").toLowerCase().includes(value.toLowerCase()));
    const None = (_, items) => items;

    var Filters = /*#__PURE__*/Object.freeze({
        __proto__: null,
        Contains: Contains,
        None: None,
        StartsWith: StartsWith,
        StartsWithPerTerm: StartsWithPerTerm
    });

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var inputStyles = `:host{vertical-align:middle}.ui5-hidden-text{position:absolute;clip:rect(1px,1px,1px,1px);user-select:none;left:-1000px;top:-1000px;pointer-events:none;font-size:0}.ui5-input-icon-root{height:100%;box-sizing:border-box}.inputIcon{color:var(--_ui5_input_icon_color);cursor:var(--_ui5_input_icon_state_cursor, pointer);opacity:var(--_ui5_input_icon_state_opacity, 1);pointer-events:var(--_ui5_input_icon_state_pointer_events, auto);outline:none;padding:var(--_ui5_input_icon_state_padding, var(--_ui5_input_icon_padding));border-inline-start:var(--_ui5_input_icon_border);min-width:1rem;min-height:1rem;border-radius:var(--_ui5_input_icon_border_radius);display:flex;align-items:center;justify-content:center}.inputIcon:focus-visible{outline:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--_ui5_input_icon_state_focus_outline_color, var(--sapContent_FocusColor));outline-offset:-.125rem}.inputIcon.inputIcon--pressed{background:var(--_ui5_input_icon_pressed_bg);box-shadow:var(--_ui5_input_icon_state_pressed_shadow, var(--_ui5_input_icon_box_shadow));border-inline-start:var(--_ui5_select_hover_icon_left_border);color:var(--_ui5_input_icon_state_pressed_color, var(--_ui5_input_icon_pressed_color))}.inputIcon:active{background-color:var(--sapButton_Active_Background);box-shadow:var(--_ui5_input_icon_state_pressed_shadow, var(--_ui5_input_icon_box_shadow));border-inline-start:var(--_ui5_select_hover_icon_left_border);color:var(--_ui5_input_icon_state_pressed_color, var(--_ui5_input_icon_pressed_color))}.inputIcon:not(.inputIcon--pressed):not(:active):hover{background:var(--_ui5_input_icon_hover_bg);box-shadow:var(--_ui5_input_icon_state_pressed_shadow, var(--_ui5_input_icon_box_shadow))}.inputIcon:hover{border-inline-start:var(--_ui5_select_hover_icon_left_border);box-shadow:var(--_ui5_input_icon_state_pressed_shadow, var(--_ui5_input_icon_box_shadow))}.ui5-input-icon-inner{display:flex;width:1rem;height:1rem;color:inherit;pointer-events:none;flex-shrink:0}.inputIcon.inputIcon--focused{outline-color:var(--_ui5_input_icon_state_focus_outline_color, var(--sapContent_FocusColor));border-inline-start-color:var(--_ui5_input_icon_state_focus_outline_color)}:host(:not([hidden])){display:inline-block}:host{width:var(--_ui5_input_width);min-width:calc(var(--_ui5_input_min_width) + (var(--_ui5-input-icons-count)*var(--_ui5_input_icon_width)));margin:var(--_ui5_input_margin_top_bottom) 0;height:var(--_ui5_input_height);color:var(--sapField_TextColor);font-size:var(--sapFontSize);font-family:var(--sapFontFamily);font-style:normal;border:var(--_ui5-input-border);border-radius:var(--_ui5_input_border_radius);box-sizing:border-box;text-align:start;transition:var(--_ui5_input_transition);background:var(--sapField_BackgroundStyle);background-color:var(--_ui5_input_background_color)}:host(:not([readonly])),:host([readonly][disabled]){box-shadow:var(--sapField_Shadow)}:host([focused]:not([opened])){border-color:var(--_ui5_input_focused_border_color);background-color:var(--sapField_Focus_Background)}.ui5-input-focusable-element{position:relative}:host([focused]:not([opened])) .ui5-input-focusable-element:after{content:var(--ui5_input_focus_pseudo_element_content);position:absolute;pointer-events:none;z-index:2;border:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--_ui5_input_focus_outline_color);border-radius:var(--_ui5_input_focus_border_radius);top:var(--_ui5_input_focus_offset);bottom:var(--_ui5_input_focus_offset);left:var(--_ui5_input_focus_offset);right:var(--_ui5_input_focus_offset)}:host([focused][readonly]:not([opened])) .ui5-input-focusable-element:after{top:var(--_ui5_input_readonly_focus_offset);bottom:var(--_ui5_input_readonly_focus_offset);left:var(--_ui5_input_readonly_focus_offset);right:var(--_ui5_input_readonly_focus_offset);border-radius:var(--_ui5_input_readonly_focus_border_radius)}.ui5-input-root:before{content:"";position:absolute;width:calc(100% - 2px);left:1px;bottom:-2px;border-bottom-left-radius:8px;border-bottom-right-radius:8px;height:var(--_ui5_input_bottom_border_height);transition:var(--_ui5_input_transition);background-color:var(--_ui5_input_bottom_border_color)}.ui5-input-root{width:100%;height:100%;position:relative;background:transparent;display:inline-block;outline:none;box-sizing:border-box;color:inherit;transition:border-color .2s ease-in-out;border-radius:var(--_ui5_input_border_radius);overflow:hidden}:host([disabled]){opacity:var(--_ui5_input_disabled_opacity);cursor:default;pointer-events:none;background-color:var(--_ui5-input_disabled_background);border-color:var(--_ui5_input_disabled_border_color)}:host([disabled]) .ui5-input-root:before,:host([readonly]) .ui5-input-root:before{content:none}[inner-input]{background:transparent;color:inherit;border:none;font-style:inherit;-webkit-appearance:none;-moz-appearance:textfield;padding:var(--_ui5_input_inner_padding);box-sizing:border-box;width:100%;text-overflow:ellipsis;flex:1;outline:none;font-size:inherit;font-family:inherit;line-height:inherit;letter-spacing:inherit;word-spacing:inherit;text-align:inherit}[inner-input][inner-input-with-icon]{padding:var(--_ui5_input_inner_padding_with_icon)}[inner-input][type=search]::-webkit-search-decoration,[inner-input][type=search]::-webkit-search-cancel-button,[inner-input][type=search]::-webkit-search-results-button,[inner-input][type=search]::-webkit-search-results-decoration{display:none}[inner-input]::-ms-reveal,[inner-input]::-ms-clear{display:none}.ui5-input-value-state-icon{height:100%;display:var(--_ui5-input-value-state-icon-display);align-items:center}.ui5-input-value-state-icon>svg{margin-right:8px}[inner-input]::selection{background:var(--sapSelectedColor);color:var(--sapContent_ContrastTextColor)}:host([disabled]) [inner-input]::-webkit-input-placeholder{visibility:hidden}:host([readonly]) [inner-input]::-webkit-input-placeholder{visibility:hidden}:host([disabled]) [inner-input]::-moz-placeholder{visibility:hidden}:host([readonly]) [inner-input]::-moz-placeholder{visibility:hidden}[inner-input]::-webkit-input-placeholder{font-weight:400;font-style:var(--_ui5_input_placeholder_style);color:var(--_ui5_input_placeholder_color);padding-right:.125rem}[inner-input]::-moz-placeholder{font-weight:400;font-style:var(--_ui5_input_placeholder_style);color:var(--_ui5_input_placeholder_color);padding-right:.125rem}:host([value-state="Negative"]) [inner-input]::-webkit-input-placeholder{color:var(--_ui5-input_error_placeholder_color);font-weight:var(--_ui5_input_value_state_error_warning_placeholder_font_weight)}:host([value-state="Negative"]) [inner-input]::-moz-placeholder{color:var(--_ui5-input_error_placeholder_color);font-weight:var(--_ui5_input_value_state_error_warning_placeholder_font_weight)}:host([value-state="Critical"]) [inner-input]::-webkit-input-placeholder{font-weight:var(--_ui5_input_value_state_error_warning_placeholder_font_weight)}:host([value-state="Critical"]) [inner-input]::-moz-placeholder{font-weight:var(--_ui5_input_value_state_error_warning_placeholder_font_weight)}:host([value-state="Positive"]) [inner-input]::-webkit-input-placeholder{color:var(--_ui5_input_placeholder_color)}:host([value-state="Positive"]) [inner-input]::-moz-placeholder{color:var(--_ui5_input_placeholder_color)}:host([value-state="Information"]) [inner-input]::-webkit-input-placeholder{color:var(--_ui5_input_placeholder_color)}:host([value-state="Information"]) [inner-input]::-moz-placeholder{color:var(--_ui5_input_placeholder_color)}.ui5-input-content{height:100%;box-sizing:border-box;display:flex;flex-direction:row;justify-content:flex-end;overflow:hidden;outline:none;background:transparent;color:inherit;border-radius:var(--_ui5_input_border_radius)}:host([readonly]:not([disabled])){border:var(--_ui5_input_readonly_border);background:var(--sapField_ReadOnly_BackgroundStyle);background-color:var(--_ui5_input_readonly_background)}:host([value-state="None"]:not([readonly]):hover),:host(:not([value-state]):not([readonly]):hover){border:var(--_ui5_input_hover_border);border-color:var(--_ui5_input_focused_border_color);box-shadow:var(--sapField_Hover_Shadow);background:var(--sapField_Hover_BackgroundStyle);background-color:var(--sapField_Hover_Background)}:host(:not([value-state]):not([readonly])[focused]:not([opened]):hover),:host([value-state="None"]:not([readonly])[focused]:not([opened]):hover){box-shadow:none}:host([focused]):not([opened]) .ui5-input-root:before{content:none}:host(:not([readonly]):not([disabled])[value-state]:not([value-state="None"]):not([value-state="Positive"]):not([value-state="Information"])){border-width:var(--_ui5_input_state_border_width)}:host([value-state="Negative"]) [inner-input],:host([value-state="Critical"]) [inner-input]{font-style:var(--_ui5_input_error_warning_font_style);text-indent:var(--_ui5_input_error_warning_text_indent)}:host([value-state="Negative"]) [inner-input]{font-weight:var(--_ui5_input_error_font_weight)}:host([value-state="Critical"]) [inner-input]{font-weight:var(--_ui5_input_warning_font_weight)}:host([value-state="Negative"]:not([readonly]):not([disabled])){background:var(--sapField_InvalidBackgroundStyle);background-color:var(--sapField_InvalidBackground);border-color:var(--_ui5_input_value_state_error_border_color);box-shadow:var(--sapField_InvalidShadow)}:host([value-state="Negative"][focused]:not([opened]):not([readonly])){background-color:var(--_ui5_input_focused_value_state_error_background);border-color:var(--_ui5_input_focused_value_state_error_border_color)}:host([value-state="Negative"][focused]:not([opened]):not([readonly])) .ui5-input-focusable-element:after{border-color:var(--_ui5_input_focused_value_state_error_focus_outline_color)}:host([value-state="Negative"]:not([readonly])) .ui5-input-root:before{background-color:var(--_ui5-input-value-state-error-border-botom-color)}:host([value-state="Negative"]:not([readonly]):not([focused]):hover),:host([value-state="Negative"]:not([readonly])[focused][opened]:hover){background-color:var(--_ui5_input_value_state_error_hover_background);box-shadow:var(--sapField_Hover_InvalidShadow)}:host([value-state="Negative"]:not([readonly]):not([disabled])),:host([value-state="Critical"]:not([readonly]):not([disabled])),:host([value-state="Information"]:not([readonly]):not([disabled])){border-style:var(--_ui5_input_error_warning_border_style)}:host([value-state="Critical"]:not([readonly]):not([disabled])){background:var(--sapField_WarningBackgroundStyle);background-color:var(--sapField_WarningBackground);border-color:var(--_ui5_input_value_state_warning_border_color);box-shadow:var(--sapField_WarningShadow)}:host([value-state="Critical"][focused]:not([opened]):not([readonly])){background-color:var(--_ui5_input_focused_value_state_warning_background);border-color:var(--_ui5_input_focused_value_state_warning_border_color)}:host([value-state="Critical"][focused]:not([opened]):not([readonly])) .ui5-input-focusable-element:after{border-color:var(--_ui5_input_focused_value_state_warning_focus_outline_color)}:host([value-state="Critical"]:not([readonly])) .ui5-input-root:before{background-color:var(--_ui5_input_value_state_warning_border_botom_color)}:host([value-state="Critical"]:not([readonly]):not([focused]):hover),:host([value-state="Critical"]:not([readonly])[focused][opened]:hover){background-color:var(--sapField_Hover_Background);box-shadow:var(--sapField_Hover_WarningShadow)}:host([value-state="Positive"]:not([readonly]):not([disabled])){background:var(--sapField_SuccessBackgroundStyle);background-color:var(--sapField_SuccessBackground);border-color:var(--_ui5_input_value_state_success_border_color);border-width:var(--_ui5_input_value_state_success_border_width);box-shadow:var(--sapField_SuccessShadow)}:host([value-state="Positive"][focused]:not([opened]):not([readonly])){background-color:var(--_ui5_input_focused_value_state_success_background);border-color:var(--_ui5_input_focused_value_state_success_border_color)}:host([value-state="Positive"][focused]:not([opened]):not([readonly])) .ui5-input-focusable-element:after{border-color:var(--_ui5_input_focused_value_state_success_focus_outline_color)}:host([value-state="Positive"]:not([readonly])) .ui5-input-root:before{background-color:var(--_ui5_input_value_state_success_border_botom_color)}:host([value-state="Positive"]:not([readonly]):not([focused]):hover),:host([value-state="Positive"]:not([readonly])[focused][opened]:hover){background-color:var(--sapField_Hover_Background);box-shadow:var(--sapField_Hover_SuccessShadow)}:host([value-state="Information"]:not([readonly]):not([disabled])){background:var(--sapField_InformationBackgroundStyle);background-color:var(--sapField_InformationBackground);border-color:var(--_ui5_input_value_state_information_border_color);border-width:var(--_ui5_input_information_border_width);box-shadow:var(--sapField_InformationShadow)}:host([value-state="Information"][focused]:not([opened]):not([readonly])){background-color:var(--_ui5_input_focused_value_state_information_background);border-color:var(--_ui5_input_focused_value_state_information_border_color)}:host([value-state="Information"]:not([readonly])) .ui5-input-root:before{background-color:var(--_ui5_input_value_success_information_border_botom_color)}:host([value-state="Information"]:not([readonly]):not([focused]):hover),:host([value-state="Information"]:not([readonly])[focused][opened]:hover){background-color:var(--sapField_Hover_Background);box-shadow:var(--sapField_Hover_InformationShadow)}::slotted([ui5-input-icon]){height:100%}.ui5-input-icon-root{min-width:var(--_ui5_input_icon_min_width);height:100%;display:flex;justify-content:center;align-items:center}::slotted([ui5-icon][slot="icon"]){align-self:start;padding:var(--_ui5_input_custom_icon_padding);box-sizing:content-box!important}:host([value-state="Negative"]) .inputIcon,:host([value-state="Critical"]) .inputIcon{padding:var(--_ui5_input_error_warning_icon_padding)}:host([value-state="Negative"][focused]) .inputIcon,:host([value-state="Critical"][focused]) .inputIcon{padding:var(--_ui5_input_error_warning_focused_icon_padding)}:host([value-state="Information"]) .inputIcon{padding:var(--_ui5_input_information_icon_padding)}:host([value-state="Information"][focused]) .inputIcon{padding:var(--_ui5_input_information_focused_icon_padding)}:host([value-state="Negative"]) ::slotted(.inputIcon[ui5-icon]),:host([value-state="Negative"]) ::slotted([ui5-icon][slot="icon"]),:host([value-state="Critical"]) ::slotted([ui5-icon][slot="icon"]){padding:var(--_ui5_input_error_warning_custom_icon_padding)}:host([value-state="Negative"][focused]) ::slotted(.inputIcon[ui5-icon]),:host([value-state="Negative"][focused]) ::slotted([ui5-icon][slot="icon"]),:host([value-state="Critical"][focused]) ::slotted([ui5-icon][slot="icon"]){padding:var(--_ui5_input_error_warning_custom_focused_icon_padding)}:host([value-state="Information"]) ::slotted([ui5-icon][slot="icon"]){padding:var(--_ui5_input_information_custom_icon_padding)}:host([value-state="Information"][focused]) ::slotted([ui5-icon][slot="icon"]){padding:var(--_ui5_input_information_custom_focused_icon_padding)}:host([value-state="Negative"]) .inputIcon:active,:host([value-state="Negative"]) .inputIcon.inputIcon--pressed{box-shadow:var(--_ui5_input_error_icon_box_shadow);color:var(--_ui5_input_icon_error_pressed_color)}:host([value-state="Negative"]) .inputIcon:not(.inputIcon--pressed):not(:active):hover{box-shadow:var(--_ui5_input_error_icon_box_shadow)}:host([value-state="Critical"]) .inputIcon:active,:host([value-state="Critical"]) .inputIcon.inputIcon--pressed{box-shadow:var(--_ui5_input_warning_icon_box_shadow);color:var(--_ui5_input_icon_warning_pressed_color)}:host([value-state="Critical"]) .inputIcon:not(.inputIcon--pressed):not(:active):hover{box-shadow:var(--_ui5_input_warning_icon_box_shadow)}:host([value-state="Information"]) .inputIcon:active,:host([value-state="Information"]) .inputIcon.inputIcon--pressed{box-shadow:var(--_ui5_input_information_icon_box_shadow);color:var(--_ui5_input_icon_information_pressed_color)}:host([value-state="Information"]) .inputIcon:not(.inputIcon--pressed):not(:active):hover{box-shadow:var(--_ui5_input_information_icon_box_shadow)}:host([value-state="Positive"]) .inputIcon:active,:host([value-state="Positive"]) .inputIcon.inputIcon--pressed{box-shadow:var(--_ui5_input_success_icon_box_shadow);color:var(--_ui5_input_icon_success_pressed_color)}:host([value-state="Positive"]) .inputIcon:not(.inputIcon--pressed):not(:active):hover{box-shadow:var(--_ui5_input_success_icon_box_shadow)}.ui5-input-clear-icon-wrapper{height:var(--_ui5_input_icon_wrapper_height);padding:0;width:var(--_ui5_input_icon_width);min-width:var(--_ui5_input_icon_width);display:flex;justify-content:center;align-items:center;box-sizing:border-box}:host([value-state]:not([value-state="None"]):not([value-state="Positive"])) .ui5-input-clear-icon-wrapper{height:var(--_ui5_input_icon_wrapper_state_height);vertical-align:top}:host([value-state="Positive"]) .ui5-input-clear-icon-wrapper{height:var(--_ui5_input_icon_wrapper_success_state_height)}[ui5-icon].ui5-input-clear-icon{padding:0;color:inherit}[inner-input]::-webkit-outer-spin-button,[inner-input]::-webkit-inner-spin-button{-webkit-appearance:inherit;margin:inherit}[ui5-responsive-popover] [ui5-input]{width:100%}:host([value-state="Negative"]),:host([value-state="Critical"]){--_ui5_input_icon_state_padding: var(--_ui5_input_error_warning_icon_padding)}:host([value-state="Information"]){--_ui5_input_icon_state_padding: var(--_ui5_input_information_icon_padding)}:host([value-state="Negative"]){--_ui5_input_icon_state_pressed_shadow: var(--_ui5_input_error_icon_box_shadow);--_ui5_input_icon_state_pressed_color: var(--_ui5_input_icon_error_pressed_color);--_ui5_input_icon_state_focus_outline_color: var(--_ui5_input_focused_value_state_error_focus_outline_color)}:host([value-state="Critical"]){--_ui5_input_icon_state_pressed_shadow: var(--_ui5_input_warning_icon_box_shadow);--_ui5_input_icon_state_pressed_color: var(--_ui5_input_icon_warning_pressed_color);--_ui5_input_icon_state_focus_outline_color: var(--_ui5_input_focused_value_state_warning_focus_outline_color)}:host([value-state="Information"]){--_ui5_input_icon_state_pressed_shadow: var(--_ui5_input_information_icon_box_shadow);--_ui5_input_icon_state_pressed_color: var(--_ui5_input_icon_information_pressed_color);--_ui5_input_icon_state_focus_outline_color: var(--sapContent_FocusColor)}:host([value-state="Positive"]){--_ui5_input_icon_state_pressed_shadow: var(--_ui5_input_success_icon_box_shadow);--_ui5_input_icon_state_pressed_color: var(--_ui5_input_icon_success_pressed_color);--_ui5_input_icon_state_focus_outline_color: var(--_ui5_input_focused_value_state_success_focus_outline_color)}:host([disabled]){--_ui5_input_icon_state_opacity: var(--sapContent_DisabledOpacity);--_ui5_input_icon_state_pointer_events: none;--_ui5_input_icon_state_cursor: default}:host([readonly]:not([disabled])){--_ui5_input_icon_state_pointer_events: none;--_ui5_input_icon_state_cursor: default}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var ResponsivePopoverCommonCss = `.input-root-phone{flex:1;position:relative;height:var(--_ui5_input_height);color:var(--sapField_TextColor);font-size:var(--sapFontSize);font-family:var(--sapFontFamily);background:var(--sapField_BackgroundStyle);background-color:var(--_ui5_input_background_color);border:var(--_ui5-input-border);border-radius:var(--_ui5_input_border_radius);box-sizing:border-box}.input-root-phone [inner-input]{padding:0 .5rem;width:100%;height:100%}.input-root-phone [inner-input]:focus{background-color:var(--sapField_Focus_Background)}.input-root-phone:focus-within:before{content:"";position:absolute;pointer-events:none;z-index:2;border:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor);border-radius:var(--_ui5_input_focus_border_radius);top:var(--_ui5_input_focus_offset);bottom:var(--_ui5_input_focus_offset);left:var(--_ui5_input_focus_offset);right:var(--_ui5_input_focus_offset)}.input-root-phone [value-state=Negative] .inputIcon[data-ui5-compact-size],.input-root-phone [value-state=Positive] .inputIcon[data-ui5-compact-size],.input-root-phone [value-state=Critical] .inputIcon[data-ui5-compact-size]{padding:.1875rem .5rem}[inner-input]{background:transparent;color:inherit;border:none;font-style:normal;-webkit-appearance:none;-moz-appearance:textfield;line-height:normal;padding:var(--_ui5_input_inner_padding);box-sizing:border-box;min-width:3rem;text-overflow:ellipsis;flex:1;outline:none;font-size:inherit;font-family:inherit;border-radius:var(--_ui5_input_border_radius)}[inner-input]::selection,[inner-input]::-moz-selection{background:var(--sapSelectedColor);color:var(--sapContent_ContrastTextColor)}[inner-input]::-webkit-input-placeholder{font-style:var(--_ui5_input_placeholder_style);color:var(--sapField_PlaceholderTextColor)}[inner-input]::-moz-placeholder{font-style:var(--_ui5_input_placeholder_style);color:var(--sapField_PlaceholderTextColor)}.input-root-phone[value-state]:not([value-state=None]){border-width:var(--_ui5_input_state_border_width)}.input-root-phone[value-state=Negative] [inner-input],.input-root-phone[value-state=Critical] [inner-input]{font-style:var(--_ui5_input_error_warning_font_style)}.input-root-phone[value-state=Negative] [inner-input]{font-weight:var(--_ui5_input_error_font_weight)}.input-root-phone[value-state=Negative]:not([readonly]){background:var(--sapField_InvalidBackgroundStyle);background-color:var(--sapField_InvalidBackground);border-color:var(--_ui5_input_value_state_error_border_color)}.input-root-phone[value-state=Negative]:not([readonly]) [inner-input]:focus{background-color:var(--_ui5_input_focused_value_state_error_background);border-color:var(--_ui5_input_focused_value_state_error_border_color)}.input-root-phone[value-state=Negative]:not([readonly]):focus-within:before{border-color:var(--_ui5_input_focused_value_state_error_focus_outline_color)}.input-root-phone[value-state=Negative]:not([readonly]):not([disabled]),.input-root-phone[value-state=Critical]:not([readonly]):not([disabled]),.input-root-phone[value-state=Information]:not([readonly]):not([disabled]){border-style:var(--_ui5_input_error_warning_border_style)}.input-root-phone[value-state=Critical]:not([readonly]){background:var(--sapField_WarningBackgroundStyle);background-color:var(--sapField_WarningBackground);border-color:var(--_ui5_input_value_state_warning_border_color)}.input-root-phone[value-state=Critical]:not([readonly]) [inner-input]:focus{background-color:var(--_ui5_input_focused_value_state_warning_background);border-color:var(--_ui5_input_focused_value_state_warning_border_color)}.input-root-phone[value-state=Critical]:not([readonly]):focus-within:before{border-color:var(--_ui5_input_focused_value_state_warning_focus_outline_color)}.input-root-phone[value-state=Positive]:not([readonly]){background:var(--sapField_SuccessBackgroundStyle);background-color:var(--sapField_SuccessBackground);border-color:var(--_ui5_input_value_state_success_border_color);border-width:var(--_ui5_input_value_state_success_border_width)}.input-root-phone[value-state=Positive]:not([readonly]) [inner-input]:focus{background-color:var(--_ui5_input_focused_value_state_success_background);border-color:var(--_ui5_input_focused_value_state_success_border_color)}.input-root-phone[value-state=Positive]:not([readonly]):focus-within:before{border-color:var(--_ui5_input_focused_value_state_success_focus_outline_color)}.input-root-phone[value-state=Information]:not([readonly]){background:var(--sapField_InformationBackgroundStyle);background-color:var(--sapField_InformationBackground);border-color:var(--_ui5_input_value_state_information_border_color);border-width:var(--_ui5_input_information_border_width)}.input-root-phone[value-state=Information]:not([readonly]) [inner-input]:focus{background-color:var(--_ui5_input_focused_value_state_information_background);border-color:var(--_ui5_input_focused_value_state_information_border_color)}.ui5-multi-combobox-toggle-button{margin-left:.5rem}.ui5-responsive-popover-header{width:100%;min-height:2.5rem;display:flex;flex-direction:column}.ui5-responsive-popover-header-text{width:100%}.ui5-responsive-popover-header .row{box-sizing:border-box;padding:.25rem 1rem;min-height:2.5rem;display:flex;justify-content:center;align-items:center;font-size:var(--sapFontHeader5Size)}.ui5-responsive-popover-footer{display:flex;justify-content:flex-end;align-items:center;width:100%;box-sizing:border-box}.ui5-responsive-popover-footer .ui5-responsive-popover-close-btn,.ui5-responsive-popover-footer .ui5-responsive-popover-footer-btn{margin-left:.5rem}.ui5-responsive-popover-header .ui5-responsive-popover-close-btn{position:absolute;right:1rem}.ui5-responsive-popover-footer .ui5-responsive-popover-footer-btn{width:4.5rem}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var ValueStateMessageCss = `.ui5-valuestatemessage-popover{border-radius:var(--_ui5_value_state_message_popover_border_radius);box-shadow:var(--_ui5_value_state_message_popover_box_shadow)}.ui5-input-value-state-message-icon{width:var(--_ui5_value_state_message_icon_width);height:var(--_ui5_value_state_message_icon_height);display:var(--_ui5_input_value_state_icon_display);position:absolute;padding-right:.375rem}.ui5-valuestatemessage-root .ui5-input-value-state-message-icon{left:var(--_ui5_input_value_state_icon_offset)}.ui5-input-value-state-message-icon[name=error]{color:var(--sapNegativeElementColor)}.ui5-input-value-state-message-icon[name=alert]{color:var(--sapCriticalElementColor)}.ui5-input-value-state-message-icon[name=success]{color:var(--sapPositiveElementColor)}.ui5-input-value-state-message-icon[name=information]{color:var(--sapInformativeElementColor)}.ui5-valuestatemessage-root{box-sizing:border-box;display:inline-block;color:var(--sapTextColor);font-size:var(--sapFontSmallSize);font-family:var(--sapFontFamily);height:auto;padding:var(--_ui5_value_state_message_padding);overflow:hidden;text-overflow:ellipsis;min-width:6.25rem;border:var(--_ui5_value_state_message_border);line-height:var(--_ui5_value_state_message_line_height)}[ui5-responsive-popover] .ui5-valuestatemessage-header,[ui5-popover] .ui5-valuestatemessage-header{min-height:var(--_ui5_value_state_message_popover_header_min_height);min-width:var(--_ui5_value_state_message_popover_header_min_width);max-width:var(--_ui5_value_state_message_popover_header_max_width);width:var(--_ui5_value_state_message_popover_header_width)}[ui5-responsive-popover] .ui5-valuestatemessage-header{padding:var(--_ui5_value_state_header_padding);border:var(--_ui5_value_state_header_border);border-bottom:var(--_ui5_value_state_header_border_bottom);flex-grow:1;position:relative}.ui5-valuestatemessage--success{background:var(--sapSuccessBackground)}.ui5-valuestatemessage--warning{background:var(--sapWarningBackground)}.ui5-valuestatemessage--error{background:var(--sapErrorBackground)}.ui5-valuestatemessage--information{background:var(--sapInformationBackground)}.ui5-responsive-popover-header:focus{outline-offset:var(--_ui5_value_state_header_offset);outline:var(--sapContent_FocusWidth) var(--sapContent_FocusStyle) var(--sapContent_FocusColor)}.ui5-valuestatemessage-popover::part(header),.ui5-valuestatemessage-popover::part(content){padding:0}.ui5-valuestatemessage-popover::part(header),.ui5-valuestatemessage-popover::part(footer){min-height:0}.ui5-valuestatemessage-popover::part(header),.ui5-popover-with-value-state-header::part(header),.ui5-popover-with-value-state-header-phone::part(header){margin-bottom:0}.ui5-popover-with-value-state-header-phone .ui5-valuestatemessage-root{padding:var(--_ui5_value_state_message_padding_phone);width:100%}.ui5-popover-with-value-state-header-phone .ui5-input-value-state-message-icon{left:var(--_ui5_value_state_message_icon_offset_phone)}.ui5-popover-with-value-state-header-phone .ui5-valuestatemessage-header{position:relative;flex:none;top:0;left:0;max-width:100%}.ui5-popover-with-value-state-header-phone::part(content){padding:0;overflow:hidden;display:flex;flex-direction:column}.ui5-popover-with-value-state-header-phone [ui5-list]{overflow:auto}[ui5-responsive-popover] .ui5-valuestatemessage--error{box-shadow:var(--_ui5_value_state_header_box_shadow_error)}[ui5-responsive-popover] .ui5-valuestatemessage--information{box-shadow:var(--_ui5_value_state_header_box_shadow_information)}[ui5-responsive-popover] .ui5-valuestatemessage--success{box-shadow:var(--_ui5_value_state_header_box_shadow_success)}[ui5-responsive-popover] .ui5-valuestatemessage--warning{box-shadow:var(--_ui5_value_state_header_box_shadow_warning)}[ui5-responsive-popover].ui5-popover-with-value-state-header .ui5-valuestatemessage-root:has(+[ui5-list]:empty){box-shadow:none}
`;

    webcomponentsBase.f("@" + "ui5" + "/" + "webcomponents-theming", "sap_horizon", async () => defaultThemeBase);
    webcomponentsBase.f("@" + "u" + "i" + "5" + "/" + "w" + "e" + "b" + "c" + "o" + "m" + "p" + "o" + "n" + "e" + "n" + "t" + "s", "sap_horizon", async () => defaultTheme, "host");
    var SuggestionsCss = `.ui5-suggestions-popover{box-shadow:var(--sapContent_Shadow1)}.ui5-suggestions-popover::part(header),.ui5-suggestions-popover::part(content){padding:0}.ui5-suggestions-popover::part(footer){padding:0 1rem}.input-root-phone.native-input-wrapper{display:contents}.input-root-phone.native-input-wrapper:before{display:none}.native-input-wrapper .ui5-input-inner-phone{margin:0}.native-input-wrapper .ui5-multi-input-mobile-dialog-button{margin-inline-start:.5rem}
`;

    /**
     * Different filtering types of the Input.
     * @public
     */
    var InputSuggestionsFilter;
    (function (InputSuggestionsFilter) {
        /**
         * Defines filtering by first symbol of each word of item's text.
         * @public
         */
        InputSuggestionsFilter["StartsWithPerTerm"] = "StartsWithPerTerm";
        /**
         * Defines filtering by starting symbol of item's text.
         * @public
         */
        InputSuggestionsFilter["StartsWith"] = "StartsWith";
        /**
         * Defines contains filtering.
         * @public
         */
        InputSuggestionsFilter["Contains"] = "Contains";
        /**
         * Removes any filtering applied while typing
         * @public
         */
        InputSuggestionsFilter["None"] = "None";
    })(InputSuggestionsFilter || (InputSuggestionsFilter = {}));
    var InputSuggestionsFilter$1 = InputSuggestionsFilter;

    var __decorate = (this && this.__decorate) || function (decorators, target, key, desc) {
        var c = arguments.length, r = c < 3 ? target : desc === null ? desc = Object.getOwnPropertyDescriptor(target, key) : desc, d;
        if (typeof Reflect === "object" && typeof Reflect.decorate === "function") r = Reflect.decorate(decorators, target, key, desc);
        else for (var i = decorators.length - 1; i >= 0; i--) if (d = decorators[i]) r = (c < 3 ? d(r) : c > 3 ? d(target, key, r) : d(target, key)) || r;
        return c > 3 && r && Object.defineProperty(target, key, r), r;
    };
    var Input_1;
    // all sementic events
    var INPUT_EVENTS;
    (function (INPUT_EVENTS) {
        INPUT_EVENTS["CHANGE"] = "change";
        INPUT_EVENTS["INPUT"] = "input";
        INPUT_EVENTS["SELECTION_CHANGE"] = "selection-change";
    })(INPUT_EVENTS || (INPUT_EVENTS = {}));
    // all user interactions
    var INPUT_ACTIONS;
    (function (INPUT_ACTIONS) {
        INPUT_ACTIONS["ACTION_ENTER"] = "enter";
        INPUT_ACTIONS["ACTION_USER_INPUT"] = "input";
    })(INPUT_ACTIONS || (INPUT_ACTIONS = {}));
    /**
     * @class
     * ### Overview
     *
     * The `ui5-input` component allows the user to enter and edit text or numeric values in one line.
     *
     * Additionally, you can provide `suggestionItems`
     * that are displayed in a popover right under the input. Keep in mind that `ui5-input` with type `Number` does not support suggestions.
     *
     * The text field can be editable or read-only (`readonly` property),
     * and it can be enabled or disabled (`disabled` property).
     * To visualize semantic states, such as "Negative" or "Critical", the `valueState` property is provided.
     * When the user makes changes to the text, the change event is fired,
     * which enables you to react on any text change.
     *
     * ### Keyboard Handling
     * The `ui5-input` provides the following keyboard shortcuts:
     *
     * - [Escape] - Closes the suggestion list, if open. If closed or not enabled, cancels changes and reverts to the value which the Input field had when it got the focus.
     * - [Enter] or [Return] - If suggestion list is open takes over the current matching item and closes it. If value state or group header is focused, does nothing.
     * - [Down] - Focuses the next matching item in the suggestion list. Selection-change event is fired.
     * - [Up] - Focuses the previous matching item in the suggestion list. Selection-change event is fired.
     * - [Home] - If focus is in the text input, moves caret before the first character. If focus is in the list, highlights the first item and updates the input accordingly.
     * - [End] - If focus is in the text input, moves caret after the last character. If focus is in the list, highlights the last item and updates the input accordingly.
     * - [Page Up] - If focus is in the list, moves highlight up by page size (10 items by default). If focus is in the input, does nothing.
     * - [Page Down] - If focus is in the list, moves highlight down by page size (10 items by default). If focus is in the input, does nothing.
     * - [Ctrl]+[Alt]+[F8] or [Command]+[Option]+[F8] - Focuses the first link in the value state message, if available. Pressing [Tab] moves the focus to the next link in the value state message, or closes the value state message if there are no more links.
     *
     * ### ES6 Module Import
     *
     * `import "@ui5/webcomponents/dist/Input.js";`
     *
     * @constructor
     * @extends UI5Element
     * @public
     * @csspart root - Used to style the root DOM element of the Input component
     * @csspart input - Used to style the native input element
     * @csspart clear-icon - Used to style the clear icon, which can be pressed to clear user input text
     * @ui5subcomponent InputIcon
     * @ui5subcomponent SuggestionItem
     * @ui5subcomponent SuggestionItemCustom
     * @ui5subcomponent SuggestionItemGroup
     */
    let Input = Input_1 = class Input extends webcomponentsBase.b {
        get formValidityMessage() {
            return this.nativeInput?.validationMessage;
        }
        get _effectiveShowSuggestions() {
            return !!(this.showSuggestions && this.Suggestions);
        }
        get formValidity() {
            return {
                valueMissing: this.nativeInput?.validity.valueMissing,
                typeMismatch: this.required && this.nativeInput?.validity.typeMismatch,
                patternMismatch: this.nativeInput?.validity.patternMismatch,
            };
        }
        async formElementAnchor() {
            return this.getFocusDomRefAsync();
        }
        get formFormattedValue() {
            return this.value;
        }
        constructor() {
            super();
            /**
             * Defines whether the component is in disabled state.
             *
             * **Note:** A disabled component is completely noninteractive.
             * @default false
             * @public
             */
            this.disabled = false;
            /**
             * Defines if characters within the suggestions are to be highlighted
             * in case the input value matches parts of the suggestions text.
             *
             * **Note:** takes effect when `showSuggestions` is set to `true`
             * @default false
             * @private
             * @since 1.0.0
             */
            this.highlight = false;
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
             * Defines whether the component is required.
             * @default false
             * @public
             * @since 1.0.0
             */
            this.required = false;
            /**
             * Defines whether the value will be autcompleted to match an item
             * @default false
             * @public
             * @since 1.4.0
             */
            this.noTypeahead = false;
            /**
             * Defines the HTML type of the component.
             *
             * **Notes:**
             *
             * - The particular effect of this property differs depending on the browser
             * and the current language settings, especially for type `Number`.
             * - The property is mostly intended to be used with touch devices
             * that use different soft keyboard layouts depending on the given input type.
             * - Type `Number` does not support suggestions.
             * @default "Text"
             * @public
             */
            this.type = "Text";
            /**
             * Defines the value of the component.
             *
             * **Note:** The property is updated upon typing.
             * @default ""
             * @formEvents change input
             * @formProperty
             * @public
             */
            this.value = "";
            /**
             * Defines the value state of the component.
             * @default "None"
             * @public
             */
            this.valueState = "None";
            /**
             * Defines whether the component should show suggestions, if such are present.
             *
             * @default false
             * @public
             */
            this.showSuggestions = false;
            /**
             * Defines whether the clear icon of the input will be shown.
             * @default false
             * @public
             * @since 1.2.0
             */
            this.showClearIcon = false;
            /**
             * Defines whether the suggestions picker is open.
             * The picker will not open if the `showSuggestions` property is set to `false`, the input is disabled or the input is readonly.
             * The picker will close automatically and `close` event will be fired if the input is not in the viewport.
             * @default false
             * @public
             * @since 2.0.0
             */
            this.open = false;
            /**
             * Defines the filter type of the component.
             * @default "None"
             * @public
             * @since 2.19.0
             */
            this.filter = InputSuggestionsFilter$1.None;
            /**
             * Defines whether the clear icon is visible.
             * @default false
             * @private
             * @since 1.2.0
             */
            this._effectiveShowClearIcon = false;
            /**
             * @private
             */
            this.focused = false;
            this.valueStateOpen = false;
            this._inputAccInfo = {};
            this._nativeInputAttributes = {};
            this._inputIconFocused = false;
            /**
             * @private
             */
            this._linksListenersArray = [];
            /**
             * Indicates whether IME composition is currently active
             * @default false
             * @private
             */
            this._isComposing = false;
            /**
             * Indicates whether link navigation is being handled.
             * @default false
             * @private
             * @since 2.11.0
             */
            this._handleLinkNavigation = false;
            // Indicates if there is selected suggestionItem.
            this.hasSuggestionItemSelected = false;
            // Represents the value before user moves selection from suggestion item to another
            // and its value is updated after each move.
            // Note: Used to register and fire "input" event upon [Space] or [Enter].
            // Note: The property "value" is updated upon selection move and can`t be used.
            this.valueBeforeItemSelection = "";
            // Represents the value before user moves selection between the suggestion items
            // and its value remains the same when the user navigates up or down the list.
            // Note: Used to cancel selection upon [Escape].
            this.valueBeforeSelectionStart = "";
            // tracks the value between focus in and focus out to detect that change event should be fired.
            this.previousValue = "";
            // Indicates, if the component is rendering for first time.
            this.firstRendering = true;
            // The typed in value.
            this.typedInValue = "";
            // The last value confirmed by the user with "ENTER"
            this.lastConfirmedValue = "";
            // Indicates, if the user is typing. Gets reset once popup is closed
            this.isTyping = false;
            // Indicates whether the value of the input is comming from a suggestion item
            this._isLatestValueFromSuggestions = false;
            this._isChangeTriggeredBySuggestion = false;
            this._indexOfSelectedItem = -1;
            this._handleResizeBound = this._handleResize.bind(this);
            this._focusedAfterClear = false;
            this._valueStateLinks = [];
        }
        onEnterDOM() {
            webcomponentsBase.f$3.register(this, this._handleResizeBound);
            y(this, this._updateAssociatedLabelsTexts.bind(this));
            this._enableComposition();
        }
        onExitDOM() {
            webcomponentsBase.f$3.deregister(this, this._handleResizeBound);
            T$1(this);
            this._removeLinksEventListeners();
            this._composition?.removeEventListeners();
        }
        _highlightSuggestionItem(item) {
            item.markupText = this.typedInValue;
        }
        _isGroupItem(item) {
            return item.hasAttribute("ui5-suggestion-item-group");
        }
        onBeforeRendering() {
            if (this.showSuggestions) {
                this.enableSuggestions();
                this._flattenItems.forEach(item => {
                    if (item.hasAttribute("ui5-suggestion-item")) {
                        this._highlightSuggestionItem(item);
                    }
                    else if (this._isGroupItem(item)) {
                        item.items?.forEach(nestedItem => {
                            this._highlightSuggestionItem(nestedItem);
                        });
                    }
                });
            }
            this._effectiveShowClearIcon = (this.showClearIcon && !!this.value && !this.readonly && !this.disabled);
            this.style.setProperty("--_ui5-input-icons-count", `${this.iconsCount}`);
            const hasItems = !!this._flattenItems.length;
            const hasValue = !!this.value;
            const isFocused = this.shadowRoot.querySelector("input") === webcomponentsBase.t();
            const preventOpenPicker = this.disabled || this.readonly;
            const shouldOpenSuggestions = !preventOpenPicker && !this._isPhone && hasItems && (this.open || (hasValue && isFocused && this.isTyping));
            if (preventOpenPicker) {
                this.open = false;
            }
            else if (!this._isPhone) {
                this.open = hasItems && (this.open || (hasValue && isFocused && this.isTyping));
            }
            if (this.shouldDisplayOnlyValueStateMessage && !shouldOpenSuggestions) {
                this.openValueStatePopover();
            }
            else {
                this.closeValueStatePopover();
            }
            const value = this.value;
            const innerInput = this.getInputDOMRefSync();
            if (!innerInput || !value) {
                return;
            }
            if (this.filter !== InputSuggestionsFilter$1.None) {
                this._filterItems(this.typedInValue);
            }
            const autoCompletedChars = innerInput.selectionEnd - innerInput.selectionStart;
            // Typehead causes issues on Android devices, so we disable it for now
            // If there is already a selection the autocomplete has already been performed
            if (this._shouldAutocomplete && !webcomponentsBase.P$1() && !autoCompletedChars && !this._isKeyNavigation) {
                const item = this._getFirstMatchingItem(value);
                if (item) {
                    if (!this._isComposing) {
                        this._handleTypeAhead(item);
                    }
                    this._selectMatchingItem(item);
                }
                else {
                    this._matchedSuggestionItem = undefined;
                }
            }
        }
        onAfterRendering() {
            if (this.showSuggestions && this.Suggestions?._getPicker()) {
                this._listWidth = this.Suggestions._getListWidth();
                // disabled ItemNavigation from the list since we are not using it
                this.Suggestions._getList()._itemNavigation._getItems = () => [];
            }
            if (this._performTextSelection) {
                // this is required to syncronize lit-html input's value and user's input
                // lit-html does not sync its stored value for the value property when the user is typing
                // if (innerInput.value !== this._innerValue) {
                // 	innerInput.value = this._innerValue;
                // }
                if (this.typedInValue.length && this.value.length) {
                    this._adjustSelectionRange();
                }
                this.fireDecoratorEvent("type-ahead");
            }
            this._performTextSelection = false;
            if (!webcomponentsBase.n$3(this._valueStateLinks, this.linksInAriaValueStateHiddenText)) {
                this._removeLinksEventListeners();
                this._addLinksEventListeners();
                this._valueStateLinks = this.linksInAriaValueStateHiddenText;
            }
        }
        _adjustSelectionRange() {
            const innerInput = this.getInputDOMRefSync();
            const visibleItems = this.Suggestions?._getItems().filter(item => !item.hidden);
            const currentItem = visibleItems?.find(item => { return item.selected || item.focused; });
            const groupItems = this._flattenItems.filter(item => this._isGroupItem(item));
            if (currentItem && !groupItems.includes(currentItem)) {
                const doesItemStartWithTypedValue = currentItem?.text?.toLowerCase().startsWith(this.typedInValue.toLowerCase());
                if (doesItemStartWithTypedValue) {
                    innerInput.setSelectionRange(this.typedInValue.length, this.value.length);
                }
                else {
                    innerInput.setSelectionRange(0, this.value.length);
                }
            }
            else {
                // No current item selected (e.g., during typing) - use default typeahead selection
                innerInput.setSelectionRange(this.typedInValue.length, this.value.length);
            }
        }
        _onkeydown(e) {
            this._isKeyNavigation = true;
            this._shouldAutocomplete = !this.noTypeahead && !(webcomponentsBase.Q(e) || webcomponentsBase.X(e) || webcomponentsBase.m$1(e));
            if (webcomponentsBase.P(e)) {
                return this._handleUp(e);
            }
            if (webcomponentsBase._(e)) {
                return this._handleDown(e);
            }
            if (webcomponentsBase.A(e)) {
                return this._handleSpace(e);
            }
            if (webcomponentsBase.x(e)) {
                return this._handleTab();
            }
            if (webcomponentsBase.b$1(e)) {
                const isValueUnchanged = this.previousValue === this.getInputDOMRefSync().value;
                this._enterKeyDown = true;
                if (isValueUnchanged) {
                    this.fireDecoratorEvent("_request-submit");
                    webcomponentsBase.l(this);
                    return;
                }
                return this._handleEnter(e);
            }
            if (webcomponentsBase.j(e)) {
                return this._handlePageUp(e);
            }
            if (webcomponentsBase.q(e)) {
                return this._handlePageDown(e);
            }
            if (webcomponentsBase.M(e)) {
                return this._handleHome(e);
            }
            if (webcomponentsBase.n$4(e)) {
                return this._handleEnd(e);
            }
            if (webcomponentsBase.m$1(e)) {
                return this._handleEscape();
            }
            if (webcomponentsBase.Co(e)) {
                return this._handleCtrlAltF8();
            }
            if (this.showSuggestions) {
                this._clearPopoverFocusAndSelection();
            }
            this._isKeyNavigation = false;
        }
        _onkeyup(e) {
            // The native Delete event does not update the value property "on time".
            // So, the (native) change event is always fired with the old value
            if (webcomponentsBase.X(e)) {
                this.value = e.target.value;
            }
            this._enterKeyDown = false;
        }
        get currentItemIndex() {
            const allItems = this.Suggestions?._getItems();
            const visibleItems = allItems.filter(item => !item.hidden);
            const currentItem = visibleItems.find(item => { return item.selected || item.focused; });
            const indexOfCurrentItem = currentItem ? visibleItems.indexOf(currentItem) : -1;
            return indexOfCurrentItem;
        }
        _handleUp(e) {
            if (this.Suggestions?.isOpened()) {
                this.Suggestions.onUp(e, this.currentItemIndex);
            }
        }
        _handleDown(e) {
            if (this.Suggestions?.isOpened()) {
                this.Suggestions.onDown(e, this.currentItemIndex);
            }
        }
        _handleSpace(e) {
            if (this.Suggestions) {
                this.Suggestions.onSpace(e);
            }
        }
        _handleTab() {
            if (this.Suggestions && (this.previousValue !== this.value)) {
                this.Suggestions.onTab();
            }
        }
        _handleCtrlAltF8() {
            this._handleLinkNavigation = true;
            const links = this.linksInAriaValueStateHiddenText;
            if (links.length) {
                links[0].focus();
            }
        }
        _addLinksEventListeners() {
            const links = this.linksInAriaValueStateHiddenText;
            links.forEach((link, index) => {
                this._linksListenersArray.push((e) => {
                    f$2(e, links, index, {
                        closeValueState: () => {
                            if (this.Suggestions?.isOpened()) {
                                this.Suggestions?.close();
                            }
                            if (this.valueStateOpen) {
                                this.closeValueStatePopover();
                            }
                        },
                        focusInput: () => {
                            this._handleLinkNavigation = false;
                            this.getInputDOMRef().focus();
                        },
                        navigateToItem: () => {
                            if (this._handleLinkNavigation) {
                                this._handleLinkNavigation = false;
                                if (this.Suggestions?.isOpened()) {
                                    this.innerFocusIn();
                                    (this.getInputDOMRef()).focus();
                                    this.Suggestions.onDown(e, this.currentItemIndex);
                                }
                            }
                            else {
                                this._handleDown(e);
                            }
                        },
                        isPopoverOpen: () => { return (this.Suggestions && this.Suggestions?.isOpened()) || false; },
                    });
                });
                link.addEventListener("keydown", this._linksListenersArray[index]);
            });
        }
        _removeLinksEventListeners() {
            const links = this.linksInAriaValueStateHiddenText;
            links.forEach((link, index) => {
                link.removeEventListener("keydown", this._linksListenersArray[index]);
            });
            this._linksListenersArray = [];
            this._handleLinkNavigation = false;
        }
        _handleEnter(e) {
            // if a group item is focused, this is false
            const suggestionItemPressed = !!(this.Suggestions?.onEnter(e));
            const innerInput = this.getInputDOMRefSync();
            let matchingItem = this._matchedSuggestionItem;
            if (!matchingItem) {
                matchingItem = this._selectableItems.find(item => {
                    return item.text?.toLowerCase() === this.value.toLowerCase();
                });
            }
            if (matchingItem) {
                const itemText = matchingItem.text || "";
                innerInput.setSelectionRange(itemText.length, itemText.length);
                if (!suggestionItemPressed) {
                    this.fireSelectionChange(matchingItem, true);
                    this.acceptSuggestion(matchingItem, true);
                    this.open = false;
                }
            }
            if (this._isPhone && !this._flattenItems.length && !this.isTypeNumber) {
                innerInput.setSelectionRange(this.value.length, this.value.length);
            }
            if (!suggestionItemPressed) {
                this.lastConfirmedValue = this.value;
                return;
            }
            this.focused = true;
        }
        _handlePageUp(e) {
            if (this._isSuggestionsFocused) {
                this.Suggestions?.onPageUp(e);
            }
            else {
                e.preventDefault();
            }
        }
        _handlePageDown(e) {
            if (this._isSuggestionsFocused) {
                this.Suggestions?.onPageDown(e);
            }
            else {
                e.preventDefault();
            }
        }
        _handleHome(e) {
            if (this._isSuggestionsFocused) {
                this.Suggestions?.onHome(e);
            }
        }
        _handleEnd(e) {
            if (this._isSuggestionsFocused) {
                this.Suggestions?.onEnd(e);
            }
        }
        _handleEscape() {
            const hasSuggestions = this.showSuggestions && !!this.Suggestions;
            const isOpen = hasSuggestions && this.open;
            const innerInput = this.getInputDOMRefSync();
            const isAutoCompleted = innerInput.selectionEnd - innerInput.selectionStart > 0;
            this.isTyping = false;
            this._matchedSuggestionItem = undefined;
            if (this.value !== this.previousValue && this.value !== this.lastConfirmedValue && !this.open) {
                this.value = this.lastConfirmedValue ? this.lastConfirmedValue : this.previousValue;
                this.fireDecoratorEvent(INPUT_EVENTS.INPUT, { inputType: "" });
                return;
            }
            if (!isOpen) {
                this.value = this.lastConfirmedValue ? this.lastConfirmedValue : this.previousValue;
                return;
            }
            if (isOpen && this.Suggestions?._isItemOnTarget()) {
                // Restore the value.
                this.value = this.typedInValue || this.valueBeforeSelectionStart;
                this.focused = true;
                return;
            }
            if (isAutoCompleted) {
                this.value = this.typedInValue;
            }
            this.focused = true;
        }
        _onfocusin(e) {
            this.focused = true; // invalidating property
            if (!this._focusedAfterClear) {
                this.previousValue = this.value;
            }
            this.valueBeforeSelectionStart = this.value;
            this._inputIconFocused = !!e.target && e.target === this.querySelector("[ui5-icon]");
            this._focusedAfterClear = false;
        }
        /**
         * Called on "focusin" of the native input HTML Element.
         * **Note:** implemented in MultiInput, but used in the Input template.
         */
        innerFocusIn() { }
        _onfocusout(e) {
            const toBeFocused = e.relatedTarget;
            if (this.Suggestions?._getPicker()?.contains(toBeFocused) || this.contains(toBeFocused) || this.getSlottedNodes("valueStateMessage").some(el => el.contains(toBeFocused))) {
                return;
            }
            this.focused = false; // invalidating property
            this._isChangeTriggeredBySuggestion = false;
            if (this.showClearIcon && !this._effectiveShowClearIcon) {
                this._clearIconClicked = false;
                this._handleChange();
            }
            this.open = false;
            this._clearPopoverFocusAndSelection();
            if (!this._clearIconClicked) {
                this.previousValue = "";
            }
            this.lastConfirmedValue = "";
            this.isTyping = false;
            if ((this.value !== this.previousValue) && this.showClearIcon) {
                this._clearIconClicked = false;
            }
        }
        _clearPopoverFocusAndSelection() {
            if (!this.showSuggestions || !this.Suggestions) {
                return;
            }
            this.hasSuggestionItemSelected = false;
            this.Suggestions?._deselectItems();
            this.Suggestions?._clearItemFocus();
        }
        _click() {
            if (webcomponentsBase.d$1() && !this.readonly && this.Suggestions) {
                this.blur();
                this.open = true;
            }
        }
        _handleChange() {
            if (this._clearIconClicked) {
                this._clearIconClicked = false;
                return;
            }
            const fireChange = () => {
                if (!this._isChangeTriggeredBySuggestion) {
                    this.fireDecoratorEvent(INPUT_EVENTS.CHANGE);
                }
                this.previousValue = this.value;
                this.typedInValue = this.value;
                this._isChangeTriggeredBySuggestion = false;
            };
            if (this.previousValue !== this.getInputDOMRefSync().value) {
                // if picker is open there might be a selected item, wait next tick to get the value applied
                if (this.Suggestions?._getPicker()?.open && this._flattenItems.some(item => item.hasAttribute("ui5-suggestion-item") && item.selected)) {
                    this._changeToBeFired = true;
                }
                else {
                    fireChange();
                    if (this._enterKeyDown) {
                        this.fireDecoratorEvent("_request-submit");
                        webcomponentsBase.l(this);
                    }
                }
            }
        }
        _clear() {
            const valueBeforeClear = this.value;
            this.value = "";
            const prevented = !this.fireDecoratorEvent(INPUT_EVENTS.INPUT, { inputType: "" });
            if (prevented) {
                this.value = valueBeforeClear;
                return;
            }
            this.typedInValue = "";
            if (!this._isPhone) {
                this.fireResetSelectionChange();
                this.focus();
                this._focusedAfterClear = true;
            }
        }
        _iconMouseDown() {
            this._clearIconClicked = true;
        }
        _scroll(e) {
            this.fireDecoratorEvent("suggestion-scroll", {
                scrollTop: e.detail.scrollTop,
                scrollContainer: e.detail.targetRef,
            });
        }
        _handleSelect() {
            this.fireDecoratorEvent("select");
        }
        _handleInput(e) {
            const eventType = (e.detail && e.detail.inputType) || "";
            this._input(e, eventType);
        }
        _handleNativeInput(e) {
            const eventType = e.inputType || "";
            this._input(e, eventType);
        }
        _input(e, eventType) {
            const inputDomRef = this.getInputDOMRefSync();
            const allowedEventTypes = [
                "deleteWordBackward",
                "deleteWordForward",
                "deleteSoftLineBackward",
                "deleteSoftLineForward",
                "deleteEntireSoftLine",
                "deleteHardLineBackward",
                "deleteHardLineForward",
                "deleteByDrag",
                "deleteByCut",
                "deleteContent",
                "deleteContentBackward",
                "deleteContentForward",
                "historyUndo",
            ];
            this._shouldAutocomplete = !allowedEventTypes.includes(eventType) && !this.noTypeahead;
            if (e.target === inputDomRef) {
                this.focused = true;
                // stop the native event, as the semantic "input" would be fired.
                e.stopImmediatePropagation();
            }
            this.fireEventByAction(INPUT_ACTIONS.ACTION_ENTER, e);
            this.hasSuggestionItemSelected = false;
            if (this.Suggestions) {
                this.Suggestions.updateSelectedItemPosition(-1);
            }
            if (this.filter && e.target.value === "") {
                this.open = false;
            }
            this.isTyping = true;
        }
        _startsWithMatchingItems(str) {
            return StartsWith(str, this._selectableItems, "text");
        }
        _getFirstMatchingItem(current) {
            if (!this._flattenItems.length) {
                return;
            }
            const matchingItems = this._startsWithMatchingItems(current).filter(item => !this._isGroupItem(item));
            if (matchingItems.length) {
                return matchingItems[0];
            }
        }
        _handleSelectionChange(e) {
            this.Suggestions?.onItemPress(e);
        }
        _selectMatchingItem(item) {
            item.selected = true;
            this._matchedSuggestionItem = item;
        }
        _filterItems(value) {
            let matchingItems = [];
            const groupItems = this._flattenItems.filter(item => this._isGroupItem(item));
            this._resetItemVisibility();
            if (groupItems.length) {
                matchingItems = this._filterGroups(this.filter, groupItems);
            }
            else {
                matchingItems = (Filters[this.filter])(value, this._selectableItems, "text");
            }
            this._selectableItems.forEach(item => {
                item.hidden = !matchingItems.includes(item);
            });
            if (matchingItems.length === 0) {
                this.open = false;
            }
        }
        _filterGroups(filterType, groupItems) {
            const filteredGroupItems = [];
            groupItems.forEach(groupItem => {
                const currentGroupItems = (Filters[filterType])(this.typedInValue, groupItem.items ?? [], "text");
                filteredGroupItems.push(...currentGroupItems);
                if (currentGroupItems.length === 0) {
                    groupItem.hidden = true;
                }
                else {
                    groupItem.hidden = false;
                }
            });
            return filteredGroupItems;
        }
        _resetItemVisibility() {
            this._flattenItems.forEach(item => {
                if (this._isGroupItem(item)) {
                    item.items?.forEach(i => {
                        i.hidden = false;
                    });
                    return;
                }
                item.hidden = false;
            });
        }
        _handleTypeAhead(item) {
            const suggestionText = item.text ? item.text : "";
            const typedValue = this.typedInValue;
            // Preserve the user's typed input case during typing
            if (suggestionText.toLowerCase().startsWith(typedValue.toLowerCase())) {
                this.value = typedValue + suggestionText.substring(typedValue.length);
            }
            this._performTextSelection = true;
            this._shouldAutocomplete = false;
        }
        _handleResize() {
            this._inputWidth = this.offsetWidth;
        }
        _updateAssociatedLabelsTexts() {
            this._associatedLabelsTexts = M(this);
            this._accessibleLabelsRefTexts = E(this);
            this._associatedDescriptionRefTexts = p$1(this);
        }
        _closePicker() {
            this.open = false;
        }
        _confirmMobileValue() {
            this._closePicker();
            this._handleChange();
        }
        _cancelMobileValue() {
            this.value = this.previousValue;
            this._closePicker();
        }
        _afterOpenPicker() {
            // Set initial focus to the native input
            if (webcomponentsBase.d$1()) {
                this.previousValue = this.value;
                (this.getInputDOMRef()).focus();
                this._composition?.addEventListeners();
            }
            this._handlePickerAfterOpen();
        }
        _afterClosePicker() {
            // close device's keyboard and prevent further typing
            if (webcomponentsBase.d$1()) {
                this.blur();
                this.focused = false;
            }
            if (this._changeToBeFired && !this._isChangeTriggeredBySuggestion) {
                this.previousValue = this.value;
                this.fireDecoratorEvent(INPUT_EVENTS.CHANGE);
            }
            else {
                this._isChangeTriggeredBySuggestion = false;
            }
            this._changeToBeFired = false;
            this.open = false;
            this.isTyping = false;
            if (this.hasSuggestionItemSelected) {
                this.focus();
            }
            const invisibleText = this.shadowRoot.querySelector(`#selectionText`);
            if (invisibleText) {
                invisibleText.textContent = "";
            }
            this._handlePickerAfterClose();
        }
        _handlePickerAfterOpen() {
            this.fireDecoratorEvent("open");
        }
        _handlePickerAfterClose() {
            this.Suggestions?._onClose();
            this.fireDecoratorEvent("close");
        }
        openValueStatePopover() {
            this.valueStateOpen = true;
        }
        closeValueStatePopover() {
            this.valueStateOpen = false;
        }
        _handleValueStatePopoverAfterClose() {
            this.valueStateOpen = false;
            this._handleLinkNavigation = false;
        }
        _getValueStatePopover() {
            return this.shadowRoot.querySelector("[ui5-popover]");
        }
        enableSuggestions() {
            if (this.Suggestions) {
                return;
            }
            const setup = (Suggestions) => {
                Suggestions.i18nBundle = Input_1.i18nBundle;
                this.Suggestions = new Suggestions(this, "suggestionItems", true, false);
            };
            // If the feature is preloaded (the user manually imported InputSuggestions.js), it is already available on the constructor
            if (Input_1.SuggestionsClass) {
                setup(Input_1.SuggestionsClass);
                // If feature is not preloaded, load it dynamically
            }
            else {
                new Promise(function (resolve, reject) { require(['demo/util/app/thirdparty/_dynamics/InputSuggestions'], resolve, reject); }).then(function (n) { return n.InputSuggestions; }).then(SuggestionsModule => {
                    setup(SuggestionsModule.default);
                });
            }
        }
        /**
         * Enables IME composition handling.
         * Dynamically loads the InputComposition feature and sets up event listeners.
         * @private
         */
        _enableComposition() {
            if (this._composition) {
                return;
            }
            const setup = (FeatureClass) => {
                this._composition = new FeatureClass({
                    getInputEl: () => this.getInputDOMRefSync(),
                    updateCompositionState: (isComposing) => {
                        this._isComposing = isComposing;
                    },
                });
                this._composition.addEventListeners();
            };
            if (Input_1.composition) {
                setup(Input_1.composition);
            }
            else {
                new Promise(function (resolve, reject) { require(['demo/util/app/thirdparty/_dynamics/InputComposition'], resolve, reject); }).then(CompositionModule => {
                    Input_1.composition = CompositionModule.default;
                    setup(CompositionModule.default);
                });
            }
        }
        acceptSuggestion(item, keyboardUsed) {
            if (this._isGroupItem(item)) {
                return;
            }
            let originalItem = item;
            if (this._matchedSuggestionItem) {
                const matchedText = this._matchedSuggestionItem.text?.toLowerCase() || "";
                const itemText = item.text?.toLowerCase() || "";
                // Only use matched item if keyboard navigation or if it's the same item (case-insensitive)
                if (keyboardUsed || matchedText === itemText) {
                    originalItem = this._matchedSuggestionItem;
                }
            }
            const itemText = originalItem.text || "";
            const fireChange = keyboardUsed
                ? this.valueBeforeItemSelection !== itemText : this.previousValue !== itemText;
            this.hasSuggestionItemSelected = true;
            this.value = itemText;
            if (fireChange && (this.previousValue !== itemText)) {
                this.valueBeforeItemSelection = itemText;
                this.lastConfirmedValue = itemText;
                this._performTextSelection = true;
                this.fireDecoratorEvent(INPUT_EVENTS.CHANGE);
                this._isChangeTriggeredBySuggestion = true;
                // value might change in the change event handler
                this.typedInValue = this.value;
                this.previousValue = this.value;
            }
            this.valueBeforeSelectionStart = "";
            this._matchedSuggestionItem = undefined;
            this.isTyping = false;
            this.open = false;
        }
        /**
         * Updates the input value on item select.
         * @param item The item that is on select
         */
        updateValueOnSelect(item) {
            const itemValue = this._isGroupItem(item) ? this.valueBeforeSelectionStart : item.text;
            this.value = itemValue || "";
            this._performTextSelection = true;
            // Update the matched item when navigating with arrows to preserve correct case on Enter
            if (!this._isGroupItem(item)) {
                this._matchedSuggestionItem = item;
            }
        }
        fireEventByAction(action, e) {
            const valueBeforeInput = this.value;
            const inputRef = this.getInputDOMRefSync();
            if (this.disabled || this.readonly) {
                return;
            }
            const inputValue = this.getInputValue();
            const isUserInput = action === INPUT_ACTIONS.ACTION_ENTER;
            this.value = inputValue;
            this.typedInValue = inputValue;
            this.valueBeforeSelectionStart = inputValue;
            const valueAfterInput = this.value;
            if (isUserInput) { // input
                const inputType = e.inputType || "";
                const prevented = !this.fireDecoratorEvent(INPUT_EVENTS.INPUT, { inputType });
                if (prevented) {
                    // if the value is not changed after preventing the input event, revert the value
                    if (valueAfterInput === this.value) {
                        this.value = valueBeforeInput;
                    }
                    inputRef && (inputRef.value = this.value);
                }
                this.fireResetSelectionChange();
            }
        }
        getInputValue() {
            const domRef = this.getDomRef();
            if (domRef) {
                return (this.getInputDOMRef()).value;
            }
            return "";
        }
        getInputDOMRef() {
            if (webcomponentsBase.d$1() && this.Suggestions) {
                const picker = this.Suggestions._getPicker();
                if (picker) {
                    return picker.querySelector(".ui5-input-inner-phone");
                }
            }
            return this.nativeInput;
        }
        getInputDOMRefSync() {
            if (webcomponentsBase.d$1() && this.Suggestions) {
                const picker = this.Suggestions._getPicker();
                if (picker) {
                    return picker.querySelector(".ui5-input-inner-phone").shadowRoot.querySelector("input");
                }
            }
            return this.nativeInput;
        }
        getArrowNavState() {
            const input = this.getInputDOMRefSync();
            if (!input) {
                return undefined;
            }
            const active = webcomponentsBase.t();
            const isInputFocused = !!active && (active === input || input.contains(active));
            if (!isInputFocused) {
                return undefined;
            }
            const caret = input.selectionStart ?? 0;
            const caretEnd = input.selectionEnd ?? caret;
            const len = input.value?.length ?? 0;
            // A non-collapsed selection is not a navigation boundary: Left/Right should
            // collapse the selection (native behaviour), not exit to the next toolbar item.
            const collapsed = caret === caretEnd;
            return { atLeftEnd: collapsed && caret === 0, atRightEnd: collapsed && caretEnd >= len };
        }
        /**
         * Returns a reference to the native input element
         * @protected
         */
        get nativeInput() {
            const domRef = this.getDomRef();
            return domRef ? domRef.querySelector(`input`) : null;
        }
        get nativeInputWidth() {
            return this.nativeInput ? this.nativeInput.offsetWidth : 0;
        }
        /**
         * Returns if the suggestions popover is scrollable.
         * The method returns `Promise` that resolves to true,
         * if the popup is scrollable and false otherwise.
         */
        isSuggestionsScrollable() {
            if (!this.Suggestions) {
                return Promise.resolve(false);
            }
            return this.Suggestions?._isScrollable();
        }
        onItemMouseDown(e) {
            e.preventDefault();
        }
        onItemSelected(suggestionItem, keyboardUsed) {
            const shouldFireSelectionChange = !keyboardUsed && !suggestionItem?.focused && this.valueBeforeItemSelection !== suggestionItem.text;
            if (shouldFireSelectionChange) {
                this.fireSelectionChange(suggestionItem, true);
            }
            this.acceptSuggestion(suggestionItem, keyboardUsed);
        }
        _handleSuggestionItemPress(e) {
            this.Suggestions?.onItemPress(e);
        }
        onItemSelect(item) {
            this.valueBeforeItemSelection = this.value;
            this.updateValueOnSelect(item);
            this.announceSelectedItem();
            this.fireSelectionChange(item, true);
        }
        get _flattenItems() {
            return this.getSlottedNodes("suggestionItems").flatMap(item => {
                return this._isGroupItem(item) ? [item, ...item.items] : [item];
            });
        }
        get _selectableItems() {
            return this._flattenItems.filter(item => !this._isGroupItem(item));
        }
        get valueStateTypeMappings() {
            return {
                "Positive": Input_1.i18nBundle.getText(VALUE_STATE_TYPE_SUCCESS),
                "Information": Input_1.i18nBundle.getText(VALUE_STATE_TYPE_INFORMATION),
                "Negative": Input_1.i18nBundle.getText(VALUE_STATE_TYPE_ERROR),
                "Critical": Input_1.i18nBundle.getText(VALUE_STATE_TYPE_WARNING),
            };
        }
        valueStateTextMappings() {
            return {
                "Positive": Input_1.i18nBundle.getText(VALUE_STATE_SUCCESS),
                "Information": Input_1.i18nBundle.getText(VALUE_STATE_INFORMATION),
                "Negative": Input_1.i18nBundle.getText(VALUE_STATE_ERROR),
                "Critical": Input_1.i18nBundle.getText(VALUE_STATE_WARNING),
            };
        }
        announceSelectedItem() {
            const invisibleText = this.shadowRoot.querySelector(`#selectionText`);
            if (invisibleText) {
                invisibleText.textContent = this.itemSelectionAnnounce;
            }
        }
        fireSelectionChange(item, isValueFromSuggestions) {
            if (this.Suggestions) {
                this.fireDecoratorEvent(INPUT_EVENTS.SELECTION_CHANGE, { item });
                this._isLatestValueFromSuggestions = isValueFromSuggestions;
            }
        }
        fireResetSelectionChange() {
            if (this._isLatestValueFromSuggestions) {
                this.fireSelectionChange(null, false);
                this.valueBeforeItemSelection = this.value;
            }
        }
        get _readonly() {
            return this.readonly && !this.disabled;
        }
        get _headerTitleText() {
            return this._associatedLabelsTexts || Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_TITLE);
        }
        get _suggestionsOkButtonText() {
            return Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_OK_BUTTON);
        }
        get _suggestionsCancelButtonText() {
            return Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_CANCEL_BUTTON);
        }
        get clearIconAccessibleName() {
            return Input_1.i18nBundle.getText(INPUT_CLEAR_ICON_ACC_NAME);
        }
        get _popupLabel() {
            return Input_1.i18nBundle.getText(INPUT_AVALIABLE_VALUES);
        }
        get inputType() {
            return this.type;
        }
        get inputNativeType() {
            return this.type.toLowerCase();
        }
        get isTypeNumber() {
            return this.type === InputType$1.Number;
        }
        get suggestionsTextId() {
            return this.showSuggestions ? `suggestionsText` : "";
        }
        get valueStateTextId() {
            return this.hasValueState ? `valueStateDesc` : "";
        }
        get _accInfoAriaDescription() {
            return (this._inputAccInfo && this._inputAccInfo.ariaDescription) || "";
        }
        get _accInfoAriaDescriptionId() {
            const hasAriaDescription = this._accInfoAriaDescription !== "";
            return hasAriaDescription ? "descr" : "";
        }
        get ariaDescriptionText() {
            return this._associatedDescriptionRefTexts || L$1(this);
        }
        get ariaDescriptionTextId() {
            return this.ariaDescriptionText ? "accessibleDescription" : "";
        }
        get ariaDescribedByIds() {
            return [
                this.suggestionsTextId,
                this.valueStateTextId,
                this._valueStateLinksShortcutsTextAccId,
                this._inputAccInfo.ariaDescribedBy,
                this._accInfoAriaDescriptionId,
                this.ariaDescriptionTextId,
            ].filter(Boolean).join(" ");
        }
        get accInfo() {
            const ariaHasPopupDefault = this.showSuggestions ? "dialog" : undefined;
            const ariaAutoCompleteDefault = this.showSuggestions ? "list" : undefined;
            return {
                "ariaRoledescription": this._inputAccInfo && (this._inputAccInfo.ariaRoledescription || undefined),
                "ariaDescribedBy": this.ariaDescribedByIds || undefined,
                "ariaInvalid": this.valueState === o$4.Negative ? true : undefined,
                "ariaHasPopup": this._inputAccInfo.ariaHasPopup ? this._inputAccInfo.ariaHasPopup : ariaHasPopupDefault,
                "ariaAutoComplete": this._inputAccInfo.ariaAutoComplete ? this._inputAccInfo.ariaAutoComplete : ariaAutoCompleteDefault,
                "role": this._inputAccInfo && this._inputAccInfo.role,
                "ariaControls": this._inputAccInfo && this._inputAccInfo.ariaControls,
                "ariaExpanded": this._inputAccInfo && this._inputAccInfo.ariaExpanded,
                "ariaDescription": this._accInfoAriaDescription,
                "accessibleDescription": this.ariaDescriptionText,
                "ariaLabel": (this._inputAccInfo && this._inputAccInfo.ariaLabel) || this._accessibleLabelsRefTexts || this.accessibleName || this._associatedLabelsTexts || undefined,
            };
        }
        get nativeInputAttributes() {
            return {
                "min": this.isTypeNumber ? this._nativeInputAttributes.min : undefined,
                "max": this.isTypeNumber ? this._nativeInputAttributes.max : undefined,
                "step": this.isTypeNumber ? (this._nativeInputAttributes.step || "any") : undefined,
            };
        }
        get ariaValueStateHiddenText() {
            if (!this.hasValueState) {
                return;
            }
            const valueState = this.valueState !== o$4.None ? this.valueStateTypeMappings[this.valueState] : "";
            if (this.shouldDisplayDefaultValueStateMessage) {
                return this.valueStateText ? `${valueState} ${this.valueStateText}` : valueState;
            }
            return this.valueStateMessage.length ? `${valueState} ${this.valueStateMessage.map(el => el.textContent).join(" ")}` : valueState;
        }
        get itemSelectionAnnounce() {
            return this.Suggestions ? this.Suggestions.itemSelectionAnnounce : "";
        }
        get linksInAriaValueStateHiddenText() {
            const links = [];
            if (this.valueStateMessage) {
                this.valueStateMessage.forEach(element => {
                    if (element.children.length) {
                        element.querySelectorAll("ui5-link").forEach(link => {
                            links.push(link);
                        });
                    }
                });
            }
            return links;
        }
        get valueStateLinksShortcutsTextAcc() {
            const links = this.linksInAriaValueStateHiddenText;
            if (!links.length) {
                return "";
            }
            if (webcomponentsBase.A$1()) {
                return links.length === 1
                    ? Input_1.i18nBundle.getText(VALUE_STATE_LINK_MAC)
                    : Input_1.i18nBundle.getText(VALUE_STATE_LINKS_MAC);
            }
            return links.length === 1
                ? Input_1.i18nBundle.getText(VALUE_STATE_LINK)
                : Input_1.i18nBundle.getText(VALUE_STATE_LINKS);
        }
        get _valueStateLinksShortcutsTextAccId() {
            return this.linksInAriaValueStateHiddenText.length > 0 ? `hiddenText-value-state-link-shortcut` : "";
        }
        get iconsCount() {
            const slottedIconsCount = this.icon ? this.icon.length : 0;
            const clearIconCount = Number(this._effectiveShowClearIcon) ?? 0;
            return slottedIconsCount + clearIconCount;
        }
        get classes() {
            return {
                popover: {
                    "ui5-suggestions-popover": this.showSuggestions,
                    "ui5-popover-with-value-state-header-phone": this._isPhone && this.showSuggestions && this.hasValueStateMessage,
                    "ui5-popover-with-value-state-header": !this._isPhone && this.showSuggestions && this.hasValueStateMessage,
                },
                popoverValueState: {
                    "ui5-valuestatemessage-root": true,
                    "ui5-valuestatemessage-header": true,
                    "ui5-valuestatemessage--success": this.valueState === o$4.Positive,
                    "ui5-valuestatemessage--error": this.valueState === o$4.Negative,
                    "ui5-valuestatemessage--warning": this.valueState === o$4.Critical,
                    "ui5-valuestatemessage--information": this.valueState === o$4.Information,
                },
            };
        }
        get styles() {
            const remSizeInPx = parseInt(getComputedStyle(document.documentElement).fontSize);
            const stylesObject = {
                suggestionPopoverHeader: {
                    "display": this._listWidth === 0 ? "none" : "inline-block",
                    "width": this._listWidth ? `${this._listWidth}px` : "",
                    "max-width": "inherit",
                },
                suggestionsPopover: {
                    "min-width": this._inputWidth ? `${this._inputWidth}px` : "",
                    "max-width": this._inputWidth && (this._inputWidth / remSizeInPx) > 40 ? `${this._inputWidth}px` : "40rem",
                },
                innerInput: {
                    "padding": "",
                },
            };
            return stylesObject;
        }
        get suggestionSeparators() {
            return "None";
        }
        get shouldDisplayOnlyValueStateMessage() {
            return this.hasValueStateMessage && !this.readonly && !this.open && this.focused;
        }
        get shouldDisplayDefaultValueStateMessage() {
            return !this.valueStateMessage.length && this.hasValueStateMessage;
        }
        get hasValueState() {
            return this.valueState !== o$4.None;
        }
        get hasValueStateMessage() {
            return this.hasValueState && this.valueState !== o$4.Positive
                && (!this._inputIconFocused // Handles the cases when valueStateMessage is forwarded (from datepicker e.g.)
                    || !!(this._isPhone && this.Suggestions)); // Handles Input with suggestions on mobile
        }
        get valueStateText() {
            return this.valueState !== o$4.None ? this.valueStateTextMappings()[this.valueState] : undefined;
        }
        get suggestionsText() {
            return Input_1.i18nBundle.getText(INPUT_SUGGESTIONS);
        }
        get availableSuggestionsCount() {
            if (this.showSuggestions && (this.value || this.Suggestions?.isOpened())) {
                const nonGroupItems = this._selectableItems;
                const isOpened = this.Suggestions?.isOpened();
                const stateText = isOpened ? Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_EXPANDED) : Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_COLLAPSED);
                switch (nonGroupItems.length) {
                    case 0:
                        return `${Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_NO_HIT)} ${stateText}`;
                    case 1:
                        return `${Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_ONE_HIT)} ${stateText}`;
                    default:
                        return `${Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_MORE_HITS, nonGroupItems.length)} ${stateText}`;
                }
            }
            return this.showSuggestions ? Input_1.i18nBundle.getText(INPUT_SUGGESTIONS_COLLAPSED) : undefined;
        }
        get step() {
            return this.isTypeNumber ? "any" : undefined;
        }
        get _isPhone() {
            return webcomponentsBase.d$1();
        }
        get _isSuggestionsFocused() {
            return !this.focused && this.Suggestions?.isOpened();
        }
        /**
         * Returns the placeholder value.
         * @protected
         */
        get _placeholder() {
            return this.placeholder;
        }
        /**
         * This method is relevant for sap_horizon theme only
         */
        get _valueStateInputIcon() {
            const iconPerValueState = {
                Negative: `<path xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd" d="M10 20C4.47715 20 0 15.5228 0 10C0 4.47715 4.47715 0 10 0C15.5228 0 20 4.47715 20 10C20 15.5228 15.5228 20 10 20ZM7.70711 13.7071C7.31658 14.0976 6.68342 14.0976 6.29289 13.7071C5.90237 13.3166 5.90237 12.6834 6.29289 12.2929L8.58579 10L6.29289 7.70711C5.90237 7.31658 5.90237 6.68342 6.29289 6.29289C6.68342 5.90237 7.31658 5.90237 7.70711 6.29289L10 8.58579L12.2929 6.29289C12.6834 5.90237 13.3166 5.90237 13.7071 6.29289C14.0976 6.68342 14.0976 7.31658 13.7071 7.70711L11.4142 10L13.7071 12.2929C14.0976 12.6834 14.0976 13.3166 13.7071 13.7071C13.3166 14.0976 12.6834 14.0976 12.2929 13.7071L10 11.4142L7.70711 13.7071Z" fill="#EE3939"/>`,
                Critical: `<path xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd" d="M11.8619 0.49298C11.6823 0.187541 11.3544 0 11 0C10.6456 0 10.3177 0.187541 10.1381 0.49298L0.138066 17.493C-0.0438112 17.8022 -0.0461447 18.1851 0.13195 18.4965C0.310046 18.8079 0.641283 19 1 19H21C21.3587 19 21.69 18.8079 21.868 18.4965C22.0461 18.1851 22.0438 17.8022 21.8619 17.493L11.8619 0.49298ZM11 6C11.5523 6 12 6.44772 12 7V10C12 10.5523 11.5523 11 11 11C10.4477 11 10 10.5523 10 10V7C10 6.44772 10.4477 6 11 6ZM11 16C11.8284 16 12.5 15.3284 12.5 14.5C12.5 13.6716 11.8284 13 11 13C10.1716 13 9.5 13.6716 9.5 14.5C9.5 15.3284 10.1716 16 11 16Z" fill="#F58B00"/>`,
                Positive: `<path xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd" d="M0 10C0 15.5228 4.47715 20 10 20C15.5228 20 20 15.5228 20 10C20 4.47715 15.5228 0 10 0C4.47715 0 0 4.47715 0 10ZM14.7071 6.29289C14.3166 5.90237 13.6834 5.90237 13.2929 6.29289L8 11.5858L6.70711 10.2929C6.31658 9.90237 5.68342 9.90237 5.29289 10.2929C4.90237 10.6834 4.90237 11.3166 5.29289 11.7071L7.29289 13.7071C7.68342 14.0976 8.31658 14.0976 8.70711 13.7071L14.7071 7.70711C15.0976 7.31658 15.0976 6.68342 14.7071 6.29289Z" fill="#36A41D"/>`,
                Information: `<path xmlns="http://www.w3.org/2000/svg" fill-rule="evenodd" clip-rule="evenodd" d="M3 0C1.34315 0 0 1.34315 0 3V15C0 16.6569 1.34315 18 3 18H15C16.6569 18 18 16.6569 18 15V3C18 1.34315 16.6569 0 15 0H3ZM9 6.5C9.82843 6.5 10.5 5.82843 10.5 5C10.5 4.17157 9.82843 3.5 9 3.5C8.17157 3.5 7.5 4.17157 7.5 5C7.5 5.82843 8.17157 6.5 9 6.5ZM9 8.5C9.55228 8.5 10 8.94772 10 9.5V13.5C10 14.0523 9.55228 14.5 9 14.5C8.44771 14.5 8 14.0523 8 13.5V9.5C8 8.94772 8.44771 8.5 9 8.5Z" fill="#1B90FF"/>`,
            };
            if (this.valueState !== o$4.None) {
                return `
			<svg xmlns="http://www.w3.org/2000/svg" width="24" height="20" viewBox="0 0 20 20" fill="none">
				${iconPerValueState[this.valueState]};
			</svg>
			`;
            }
            return "";
        }
        /**
         * This method is relevant for sap_horizon theme only
         */
        get _valueStateMessageInputIcon() {
            const iconPerValueState = {
                Negative: "error",
                Critical: "alert",
                Positive: "sys-enter-2",
                Information: "information",
            };
            return this.valueState !== o$4.None ? iconPerValueState[this.valueState] : "";
        }
        /**
         * Returns the caret position inside the native input
         * @protected
         */
        getCaretPosition() {
            return n$2(this.nativeInput);
        }
        /**
         * Sets the caret to a certain position inside the native input
         * @protected
         */
        setCaretPosition(pos) {
            o$2(this.nativeInput, pos);
        }
        /**
         * Removes the fractional part of floating-point number.
         * @param value the numeric value of Input of type "Number"
         */
        removeFractionalPart(value) {
            if (value.includes(".")) {
                return value.slice(0, value.indexOf("."));
            }
            if (value.includes(",")) {
                return value.slice(0, value.indexOf(","));
            }
            return value;
        }
    };
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "disabled", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "highlight", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "placeholder", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "readonly", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "required", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "noTypeahead", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "type", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "value", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "valueState", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "name", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "showSuggestions", void 0);
    __decorate([
        webcomponentsBase.s({ type: Number })
    ], Input.prototype, "maxlength", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "accessibleName", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "accessibleNameRef", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "accessibleDescription", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "accessibleDescriptionRef", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "showClearIcon", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "open", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "filter", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "_effectiveShowClearIcon", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "focused", void 0);
    __decorate([
        webcomponentsBase.s()
    ], Input.prototype, "hint", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean })
    ], Input.prototype, "valueStateOpen", void 0);
    __decorate([
        webcomponentsBase.s({ type: Object })
    ], Input.prototype, "_inputAccInfo", void 0);
    __decorate([
        webcomponentsBase.s({ type: Object })
    ], Input.prototype, "_nativeInputAttributes", void 0);
    __decorate([
        webcomponentsBase.s({ type: Number })
    ], Input.prototype, "_inputWidth", void 0);
    __decorate([
        webcomponentsBase.s({ type: Number })
    ], Input.prototype, "_listWidth", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], Input.prototype, "_inputIconFocused", void 0);
    __decorate([
        webcomponentsBase.s({ noAttribute: true })
    ], Input.prototype, "_associatedLabelsTexts", void 0);
    __decorate([
        webcomponentsBase.s({ noAttribute: true })
    ], Input.prototype, "_accessibleLabelsRefTexts", void 0);
    __decorate([
        webcomponentsBase.s({ noAttribute: true })
    ], Input.prototype, "_associatedDescriptionRefTexts", void 0);
    __decorate([
        webcomponentsBase.s({ type: Object })
    ], Input.prototype, "Suggestions", void 0);
    __decorate([
        webcomponentsBase.s({ type: Array, noAttribute: true })
    ], Input.prototype, "_linksListenersArray", void 0);
    __decorate([
        webcomponentsBase.s({ type: Boolean, noAttribute: true })
    ], Input.prototype, "_isComposing", void 0);
    __decorate([
        webcomponentsBase.d({ type: HTMLElement, "default": true })
    ], Input.prototype, "suggestionItems", void 0);
    __decorate([
        webcomponentsBase.d()
    ], Input.prototype, "icon", void 0);
    __decorate([
        webcomponentsBase.d({
            type: HTMLElement,
            invalidateOnChildChange: true,
        })
    ], Input.prototype, "valueStateMessage", void 0);
    __decorate([
        i$2("@ui5/webcomponents")
    ], Input, "i18nBundle", void 0);
    Input = Input_1 = __decorate([
        webcomponentsBase.m({
            tag: "ui5-input",
            languageAware: true,
            formAssociated: true,
            renderer: y$1,
            template: InputTemplate,
            styles: [
                inputStyles,
                ResponsivePopoverCommonCss,
                ValueStateMessageCss,
                SuggestionsCss,
            ],
        })
        /**
         * Fired when the input operation has finished by pressing Enter or on focusout.
         * @public
         */
        ,
        l$4("change", {
            bubbles: true,
        }),
        l$4("_request-submit", {
            bubbles: true,
        })
        /**
         * Fired when the value of the component changes at each keystroke,
         * and when a suggestion item has been selected.
         * @public
         */
        ,
        l$4("input", {
            bubbles: true,
            cancelable: true,
        })
        /**
         * Fired when some text has been selected.
         *
         * @since 2.0.0
         * @public
         */
        ,
        l$4("select", {
            bubbles: true,
        })
        /**
         * Fired when the user navigates to a suggestion item via the ARROW keys,
         * as a preview, before the final selection.
         * @param {HTMLElement} item The previewed suggestion item.
         * @public
         * @since 2.0.0
         */
        ,
        l$4("selection-change", {
            bubbles: true,
        })
        /**
         * Fires when a suggestion item is autocompleted in the input.
         *
         * @private
         */
        ,
        l$4("type-ahead", {
            bubbles: true,
        })
        /**
         * Fired when the user scrolls the suggestion popover.
         * @param {Integer} scrollTop The current scroll position.
         * @param {HTMLElement} scrollContainer The scroll container.
         * @protected
         * @since 1.0.0
         */
        ,
        l$4("suggestion-scroll", {
            bubbles: true,
        })
        /**
         * Fired when the suggestions picker is open.
         * @public
         * @since 2.0.0
         */
        ,
        l$4("open", {
            bubbles: true,
        })
        /**
         * Fired when the suggestions picker is closed.
         * @public
         * @since 2.0.0
         */
        ,
        l$4("close")
    ], Input);
    Input.define();
    var Input$1 = Input;

    exports.A = A;
    exports.ACC_STATE_DISABLED = ACC_STATE_DISABLED;
    exports.ACC_STATE_EMPTY = ACC_STATE_EMPTY;
    exports.ACC_STATE_MULTIPLE_CONTROLS = ACC_STATE_MULTIPLE_CONTROLS;
    exports.ACC_STATE_READONLY = ACC_STATE_READONLY;
    exports.ACC_STATE_REQUIRED = ACC_STATE_REQUIRED;
    exports.ACC_STATE_SINGLE_CONTROL = ACC_STATE_SINGLE_CONTROL;
    exports.ARIA_LABEL_LIST_DELETABLE = ARIA_LABEL_LIST_DELETABLE;
    exports.ARIA_LABEL_LIST_ITEM_CHECKBOX = ARIA_LABEL_LIST_ITEM_CHECKBOX;
    exports.ARIA_LABEL_LIST_ITEM_RADIO_BUTTON = ARIA_LABEL_LIST_ITEM_RADIO_BUTTON;
    exports.ARIA_LABEL_LIST_MULTISELECTABLE = ARIA_LABEL_LIST_MULTISELECTABLE;
    exports.ARIA_LABEL_LIST_SELECTABLE = ARIA_LABEL_LIST_SELECTABLE;
    exports.BUSY_INDICATOR_TITLE = BUSY_INDICATOR_TITLE;
    exports.BUTTON_ARIA_TYPE_ACCEPT = BUTTON_ARIA_TYPE_ACCEPT;
    exports.BUTTON_ARIA_TYPE_ATTENTION = BUTTON_ARIA_TYPE_ATTENTION;
    exports.BUTTON_ARIA_TYPE_EMPHASIZED = BUTTON_ARIA_TYPE_EMPHASIZED;
    exports.BUTTON_ARIA_TYPE_REJECT = BUTTON_ARIA_TYPE_REJECT;
    exports.BUTTON_BADGE_MANY_ITEMS = BUTTON_BADGE_MANY_ITEMS;
    exports.BUTTON_BADGE_ONE_ITEM = BUTTON_BADGE_ONE_ITEM;
    exports.BUTTON_ROLE_DESCRIPTION = BUTTON_ROLE_DESCRIPTION;
    exports.CHECKBOX_ARIA_TYPE = CHECKBOX_ARIA_TYPE;
    exports.CHECKBOX_CHECKED = CHECKBOX_CHECKED;
    exports.CHECKBOX_NOT_CHECKED = CHECKBOX_NOT_CHECKED;
    exports.DELETE = DELETE;
    exports.DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE = DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE;
    exports.DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE_RESIZABLE = DIALOG_ARIA_DESCRIBEDBY_DRAGGABLE_RESIZABLE;
    exports.DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE = DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE;
    exports.DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE_RESIZABLE = DIALOG_ARIA_DESCRIBEDBY_REACH_DRAGGABLE_RESIZABLE;
    exports.DIALOG_ARIA_DESCRIBEDBY_REACH_RESIZABLE = DIALOG_ARIA_DESCRIBEDBY_REACH_RESIZABLE;
    exports.DIALOG_ARIA_DESCRIBEDBY_RESIZABLE = DIALOG_ARIA_DESCRIBEDBY_RESIZABLE;
    exports.DIALOG_CONTENT_ARIA_LABEL = DIALOG_CONTENT_ARIA_LABEL;
    exports.DIALOG_DRAG_AND_RESIZE_HANDLE_ARIA_LABEL = DIALOG_DRAG_AND_RESIZE_HANDLE_ARIA_LABEL;
    exports.DIALOG_DRAG_HANDLE_ARIA_LABEL = DIALOG_DRAG_HANDLE_ARIA_LABEL;
    exports.DIALOG_FOOTER_ARIA_LABEL = DIALOG_FOOTER_ARIA_LABEL;
    exports.DIALOG_FULLSCREEN_MAXIMIZE = DIALOG_FULLSCREEN_MAXIMIZE;
    exports.DIALOG_FULLSCREEN_RESTORE = DIALOG_FULLSCREEN_RESTORE;
    exports.DIALOG_HANDLE_ARIA_ROLEDESCRIPTION = DIALOG_HANDLE_ARIA_ROLEDESCRIPTION;
    exports.DIALOG_HEADER_ARIA_LABEL = DIALOG_HEADER_ARIA_LABEL;
    exports.DIALOG_RESIZE_HANDLE_ARIA_LABEL = DIALOG_RESIZE_HANDLE_ARIA_LABEL;
    exports.DIALOG_RESIZE_HANDLE_TOOLTIP = DIALOG_RESIZE_HANDLE_TOOLTIP;
    exports.E = E;
    exports.EMPTY_INDICATOR_ACCESSIBLE_TEXT = EMPTY_INDICATOR_ACCESSIBLE_TEXT;
    exports.EMPTY_INDICATOR_SYMBOL = EMPTY_INDICATOR_SYMBOL;
    exports.EXPANDABLE_TEXT_CLOSE = EXPANDABLE_TEXT_CLOSE;
    exports.EXPANDABLE_TEXT_SHOW_LESS = EXPANDABLE_TEXT_SHOW_LESS;
    exports.EXPANDABLE_TEXT_SHOW_LESS_POPOVER_ARIA_LABEL = EXPANDABLE_TEXT_SHOW_LESS_POPOVER_ARIA_LABEL;
    exports.EXPANDABLE_TEXT_SHOW_MORE = EXPANDABLE_TEXT_SHOW_MORE;
    exports.EXPANDABLE_TEXT_SHOW_MORE_POPOVER_ARIA_LABEL = EXPANDABLE_TEXT_SHOW_MORE_POPOVER_ARIA_LABEL;
    exports.FORM_CHECKABLE_REQUIRED = FORM_CHECKABLE_REQUIRED;
    exports.FORM_SELECTABLE_REQUIRED2 = FORM_SELECTABLE_REQUIRED2;
    exports.Fragment = Fragment;
    exports.GROUP_HEADER_TEXT = GROUP_HEADER_TEXT;
    exports.ICON_EXIT_FULL_SCREEN = ICON_EXIT_FULL_SCREEN;
    exports.ICON_FULL_SCREEN = ICON_FULL_SCREEN;
    exports.Icon = Icon$1;
    exports.Input = Input$1;
    exports.L = L$1;
    exports.LABEL_COLON = LABEL_COLON;
    exports.LINK_EMPHASIZED = LINK_EMPHASIZED;
    exports.LINK_ROLE_DESCRIPTION = LINK_ROLE_DESCRIPTION;
    exports.LINK_SUBTLE = LINK_SUBTLE;
    exports.LISTITEMCUSTOM_TYPE_TEXT = LISTITEMCUSTOM_TYPE_TEXT;
    exports.LIST_ITEM_ACTIVE = LIST_ITEM_ACTIVE;
    exports.LIST_ITEM_GROUP_HEADER = LIST_ITEM_GROUP_HEADER;
    exports.LIST_ITEM_NOT_SELECTED = LIST_ITEM_NOT_SELECTED;
    exports.LIST_ITEM_POSITION = LIST_ITEM_POSITION;
    exports.LIST_ITEM_SELECTED = LIST_ITEM_SELECTED;
    exports.LIST_ROLE_DESCRIPTION = LIST_ROLE_DESCRIPTION;
    exports.LIST_ROLE_LISTBOX_GROUP_DESCRIPTION = LIST_ROLE_LISTBOX_GROUP_DESCRIPTION;
    exports.LIST_ROLE_LIST_GROUP_DESCRIPTION = LIST_ROLE_LIST_GROUP_DESCRIPTION;
    exports.LOAD_MORE_TEXT = LOAD_MORE_TEXT;
    exports.M = M;
    exports.Popover = Popover$1;
    exports.PopoverTemplate = PopoverTemplate;
    exports.Popup = Popup$1;
    exports.PopupAccessibleRole = PopupAccessibleRole$1;
    exports.PopupTemplate = PopupTemplate;
    exports.PopupsCommonCss = PopupsCommonCss;
    exports.RESPONSIVE_POPOVER_CLOSE_DIALOG_BUTTON = RESPONSIVE_POPOVER_CLOSE_DIALOG_BUTTON;
    exports.T = T$1;
    exports.Title = Title$1;
    exports.VALUE_STATE_ERROR = VALUE_STATE_ERROR;
    exports.VALUE_STATE_INFORMATION = VALUE_STATE_INFORMATION;
    exports.VALUE_STATE_SUCCESS = VALUE_STATE_SUCCESS;
    exports.VALUE_STATE_WARNING = VALUE_STATE_WARNING;
    exports.b = b;
    exports.decline = decline;
    exports.defaultTheme = defaultTheme;
    exports.defaultThemeBase = defaultThemeBase;
    exports.i = i$2;
    exports.i$1 = i;
    exports.jsx = jsx;
    exports.jsxs = jsxs;
    exports.l = l$4;
    exports.m = m;
    exports.n = n;
    exports.o = o$4;
    exports.p = p$1;
    exports.resizeCorner = resizeCorner;
    exports.v = v;
    exports.y = y$1;
    exports.y$1 = y;

}));
