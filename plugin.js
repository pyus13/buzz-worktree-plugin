// Worktrees for Buzz. Built from src/ by build.mjs; edit the sources, not plugin.js.
//
// Performance rules this file keeps:
// - `apply` only registers things. It starts no process and reads no repository.
// - Git, du, gh and the transcript search run only while the Worktrees page is
//   open, one process at a time, at low priority (see helper.sh).
// - Everything learned is cached on this device, so reopening is instant, and
//   transcripts are searched again only where they changed.
export const inject = ["react", "pages", "host", "agents", "navigation", "relay"];

const PLUGIN_ID = "pyus13.worktrees";
const STORE_KEY = "pyus13.worktrees.v2";
const VIEW_KEY = "pyus13.worktrees.view.v1";
const ICONS = {"app-androidstudio":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><path fill=\"#073042\" d=\"M51.3 17.7H23.2C17.6 17.7 13 22.3 13 28c-.2 5.5 4.2 10.1 9.7 10.3h28.9l-.3-20.6z\"/><path fill=\"#4285F4\" d=\"M115 109.3H23.2c-5.7 0-10.2-4.6-10.2-10.3V27.9c0 5.7 4.6 10.3 10.2 10.4h76.9s15-1.3 15 10v61z\"/><path fill=\"#3870B2\" d=\"M72.2 72.9C76.3 69.8 77.1 64 74 60c-1.7-2.2-4.3-3.6-7.1-3.7h.3c.5-.1 1.1-.1 1.6 0v-5.7c0-.7-.3-1.3-.9-1.6-.9-.5-2-.2-2.5.7-.2.3-.3.6-.2 1v5.8c-5 .8-8.5 5.5-7.7 10.6v.1c.4 2.4 1.7 4.6 3.7 6l-16.9 36.2h11l7.8-16.6c.9-2 3.3-2.9 5.4-1.9.8.4 1.5 1.1 1.9 1.9l8.1 16.6h11.2L72.2 72.9zm-5.7-1.6c-3.2 0-5.7-2.6-5.7-5.8 0-3.2 2.6-5.7 5.8-5.6 1.5 0 2.8.6 3.9 1.6 2.3 2.2 2.3 5.8.1 8.1-1 1-2.5 1.7-4.1 1.7z\"/><path fill=\"#FFF\" d=\"M45.2 22.7h39.4v7.2H45.2v-7.2z\"/><path fill=\"#073042\" d=\"M63.5 59.8c3.1 0 5.7 2.6 5.6 5.8 0 3.1-2.6 5.7-5.8 5.6-3.1 0-5.6-2.6-5.6-5.7 0-1.5.6-2.9 1.7-4s2.6-1.7 4.1-1.7zm2.2-3.3v-6c0-.7-.3-1.3-.9-1.6-.9-.5-2-.2-2.5.7-.2.3-.3.6-.2 1v5.8c-5 .8-8.5 5.5-7.7 10.6v.1c.4 2.4 1.7 4.6 3.7 6l-21.3 45.7c-.8 1.6-.7 3.6.4 5.1 1.6 2.3 4.7 2.9 7 1.3.8-.5 1.4-1.3 1.8-2.1l14.2-30.4c.9-2 3.3-2.9 5.4-1.9.8.4 1.5 1.1 1.9 1.9L82 122.8c1.2 2.5 4.2 3.5 6.7 2.3 2.5-1.2 3.5-4.2 2.3-6.7L69.1 72.9c4-3.2 4.7-9.1 1.5-13.1-1.2-1.6-2.9-2.7-4.9-3.3\"/><path fill=\"#3DDC84\" d=\"M78.8 29.1c-1.5 0-2.7-1.1-2.7-2.6 0-.7.3-1.5.8-2 1.1-1 2.7-1 3.8 0 .5.5.8 1.2.8 1.9-.1 1.5-1.2 2.6-2.7 2.7M49.2 29c-1.5 0-2.7-1.2-2.7-2.6 0-.7.3-1.4.8-1.9.9-1.1 2.6-1.3 3.7-.4h.1c1.1 1 1.2 2.7.2 3.8l-.3.4c-.5.5-1.2.8-1.9.8m30.5-16.2l5.3-9.2c.3-.5.1-1.1-.3-1.5-.5-.2-1-.1-1.3.3L77.8 12C69 8.1 59 8.1 50.3 12l-5.4-9.4c-.2-.3-.6-.6-1-.6s-.8.2-1 .6c-.2.3-.2.8 0 1.1l5.4 9.2C38.9 18 32.8 27.6 31.9 38.2h64.2c-.8-10.7-7-20.2-16.4-25.3\"/><path fill=\"#073042\" d=\"M105.6 58.1h-4.2c-.2.1-.4.3-.4.6v66.5c0 .3.2.5.5.5h4.4c5.1 0 9.2-4.2 9.2-9.2V48.8c0 5.1-4.1 9.2-9.2 9.2h-.3z\"/></svg>","app-cursor":"<svg role=\"img\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M11.503.131 1.891 5.678a.84.84 0 0 0-.42.726v11.188c0 .3.162.575.42.724l9.609 5.55a1 1 0 0 0 .998 0l9.61-5.55a.84.84 0 0 0 .42-.724V6.404a.84.84 0 0 0-.42-.726L12.497.131a1.01 1.01 0 0 0-.996 0M2.657 6.338h18.55c.263 0 .43.287.297.515L12.23 22.918c-.062.107-.229.064-.229-.06V12.335a.59.59 0 0 0-.295-.51l-9.11-5.257c-.109-.063-.064-.23.061-.23\"/></svg>","app-intellij":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"> <defs> <linearGradient id=\"a\" gradientUnits=\"userSpaceOnUse\" x1=\"11.16\" y1=\"59.21\" x2=\"58.94\" y2=\"56.78\" gradientTransform=\"rotate(.104) scale(1.21905)\"> <stop offset=\".09\" stop-color=\"#fc801d\"/> <stop offset=\".23\" stop-color=\"#b07f61\"/> <stop offset=\".41\" stop-color=\"#577db3\"/> <stop offset=\".53\" stop-color=\"#1e7ce6\"/> <stop offset=\".59\" stop-color=\"#087cfa\"/> </linearGradient> <linearGradient id=\"b\" gradientUnits=\"userSpaceOnUse\" x1=\"89.05\" y1=\"54.12\" x2=\"73.12\" y2=\"6.52\" gradientTransform=\"rotate(.104) scale(1.21905)\"> <stop offset=\"0\" stop-color=\"#fe2857\"/> <stop offset=\".08\" stop-color=\"#cb3979\"/> <stop offset=\".16\" stop-color=\"#9e4997\"/> <stop offset=\".25\" stop-color=\"#7557b2\"/> <stop offset=\".34\" stop-color=\"#5362c8\"/> <stop offset=\".44\" stop-color=\"#386cda\"/> <stop offset=\".54\" stop-color=\"#2373e8\"/> <stop offset=\".66\" stop-color=\"#1478f2\"/> <stop offset=\".79\" stop-color=\"#0b7bf8\"/> <stop offset=\"1\" stop-color=\"#087cfa\"/> </linearGradient> <linearGradient id=\"c\" gradientUnits=\"userSpaceOnUse\" x1=\"18.72\" y1=\"26.61\" x2=\"78.8\" y2=\"125.99\" gradientTransform=\"rotate(.104) scale(1.21905)\"> <stop offset=\"0\" stop-color=\"#fe2857\"/> <stop offset=\".08\" stop-color=\"#fe295f\"/> <stop offset=\".21\" stop-color=\"#ff2d76\"/> <stop offset=\".3\" stop-color=\"#ff318c\"/> <stop offset=\".38\" stop-color=\"#ea3896\"/> <stop offset=\".55\" stop-color=\"#b248ae\"/> <stop offset=\".79\" stop-color=\"#5a63d6\"/> <stop offset=\"1\" stop-color=\"#087cfa\"/> </linearGradient> </defs> <path fill=\"url(#a)\" d=\"M23.492 88.027 6.277 74.434 16.41 55.676l15.223 5.094Zm0 0\"/> <path fill=\"#087cfa\" d=\"m121.988 36.68-2.105 67.78L74.8 122.517l-24.55-15.849Zm0 0\"/> <path fill=\"url(#b)\" d=\"M121.988 36.68 99.68 58.44 71.035 23.297l14.14-15.899Zm0 0\"/> <path fill=\"url(#c)\" d=\"m50.25 106.668-35.852 12.957 7.508-26.293 9.727-32.562L4.96 51.848 21.906 5.484l38.301 4.524L99.68 58.44Zm0 0\"/> <path fill=\"#000\" d=\"M27.43 27.43h73.14v73.14H27.43Zm0 0\"/> <path fill=\"#fff\" d=\"M36.547 86.746h27.43v4.574h-27.43Zm13.691-45.152v-4.996h-13.64v4.996h3.824v17.261h-3.824v5h13.64v-5h-3.816V41.594Zm13.078 22.648a10.802 10.802 0 0 1-5.351-1.219 12.299 12.299 0 0 1-3.559-2.875l3.766-4.207c.687.778 1.484 1.45 2.367 2a4.849 4.849 0 0 0 2.621.73 3.46 3.46 0 0 0 2.668-1.058 5.07 5.07 0 0 0 .977-3.449V36.57h6.093v17.86a12.384 12.384 0 0 1-.668 4.254 7.919 7.919 0 0 1-4.964 4.879 12.097 12.097 0 0 1-4.036.632\"/> </svg>","app-vscode":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><mask id=\"a\" width=\"128\" height=\"128\" x=\"0\" y=\"0\" maskUnits=\"userSpaceOnUse\" style=\"mask-type:alpha\"><path fill=\"#fff\" fill-rule=\"evenodd\" d=\"M90.767 127.126a7.968 7.968 0 0 0 6.35-.244l26.353-12.681a8 8 0 0 0 4.53-7.209V21.009a8 8 0 0 0-4.53-7.21L97.117 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026L15.6 32.013a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.335 5.335 0 0 0-.006 7.888L20.796 64 1.74 81.387a5.336 5.336 0 0 0 .006 7.887l7.048 6.411a5.327 5.327 0 0 0 6.807.303l21.974-16.68 50.45 46.025a7.96 7.96 0 0 0 2.743 1.793Zm5.252-92.183L57.74 64l38.28 29.058V34.943Z\" clip-rule=\"evenodd\"/></mask><g mask=\"url(#a)\"><path fill=\"#0065A9\" d=\"M123.471 13.82 97.097 1.12A7.973 7.973 0 0 0 88 2.668L1.662 81.387a5.333 5.333 0 0 0 .006 7.887l7.052 6.411a5.333 5.333 0 0 0 6.811.303l103.971-78.875c3.488-2.646 8.498-.158 8.498 4.22v-.306a8.001 8.001 0 0 0-4.529-7.208Z\"/><g filter=\"url(#b)\"><path fill=\"#007ACC\" d=\"m123.471 114.181-26.374 12.698A7.973 7.973 0 0 1 88 125.333L1.662 46.613a5.333 5.333 0 0 1 .006-7.887l7.052-6.411a5.333 5.333 0 0 1 6.811-.303l103.971 78.874c3.488 2.647 8.498.159 8.498-4.219v.306a8.001 8.001 0 0 1-4.529 7.208Z\"/></g><g filter=\"url(#c)\"><path fill=\"#1F9CF0\" d=\"M97.098 126.882A7.977 7.977 0 0 1 88 125.333c2.952 2.952 8 .861 8-3.314V5.98c0-4.175-5.048-6.266-8-3.313a7.977 7.977 0 0 1 9.098-1.549L123.467 13.8A8 8 0 0 1 128 21.01v85.982a8 8 0 0 1-4.533 7.21l-26.369 12.681Z\"/></g><path fill=\"url(#d)\" fill-rule=\"evenodd\" d=\"M90.69 127.126a7.968 7.968 0 0 0 6.349-.244l26.353-12.681a8 8 0 0 0 4.53-7.21V21.009a8 8 0 0 0-4.53-7.21L97.039 1.12a7.97 7.97 0 0 0-9.093 1.548l-50.45 46.026-21.974-16.68a5.328 5.328 0 0 0-6.807.302l-7.048 6.411a5.336 5.336 0 0 0-.006 7.888L20.718 64 1.662 81.386a5.335 5.335 0 0 0 .006 7.888l7.048 6.411a5.328 5.328 0 0 0 6.807.303l21.975-16.681 50.45 46.026a7.959 7.959 0 0 0 2.742 1.793Zm5.252-92.184L57.662 64l38.28 29.057V34.943Z\" clip-rule=\"evenodd\" opacity=\"0.25\" style=\"mix-blend-mode:overlay\"/></g><defs><filter id=\"b\" width=\"144.744\" height=\"113.408\" x=\"-8.41115\" y=\"22.5944\" color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"/><feColorMatrix in=\"SourceAlpha\" result=\"hardAlpha\" values=\"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0\"/><feOffset/><feGaussianBlur stdDeviation=\"4.16667\"/><feColorMatrix values=\"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0\"/><feBlend in2=\"BackgroundImageFix\" mode=\"overlay\" result=\"effect1_dropShadow_1_36\"/><feBlend in=\"SourceGraphic\" in2=\"effect1_dropShadow_1_36\" result=\"shape\"/></filter><filter id=\"c\" width=\"56.6667\" height=\"144.007\" x=\"79.6667\" y=\"-8.0035\" color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"/><feColorMatrix in=\"SourceAlpha\" result=\"hardAlpha\" values=\"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 127 0\"/><feOffset/><feGaussianBlur stdDeviation=\"4.16667\"/><feColorMatrix values=\"0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0.25 0\"/><feBlend in2=\"BackgroundImageFix\" mode=\"overlay\" result=\"effect1_dropShadow_1_36\"/><feBlend in=\"SourceGraphic\" in2=\"effect1_dropShadow_1_36\" result=\"shape\"/></filter><linearGradient id=\"d\" x1=\"63.9222\" x2=\"63.9222\" y1=\"0.329902\" y2=\"127.67\" gradientUnits=\"userSpaceOnUse\"><stop stop-color=\"#fff\"/><stop offset=\"1\" stop-color=\"#fff\" stop-opacity=\"0\"/></linearGradient></defs></svg>","app-xcode":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 128 128\"><linearGradient id=\"xcode-original-a\" gradientUnits=\"userSpaceOnUse\" x1=\"63.947\" y1=\"114.165\" x2=\"63.947\" y2=\"13.784\"><stop offset=\"0\" stop-color=\"#1578e4\"/><stop offset=\"1\" stop-color=\"#00c3f2\"/></linearGradient><path d=\"M35.7 13.8h56.5c12.1 0 21.9 9.8 21.9 21.9v56.5c0 12.1-9.8 21.9-21.9 21.9H35.7c-12.1 0-21.9-9.8-21.9-21.9V35.7c0-12.1 9.8-21.9 21.9-21.9z\" fill=\"url(#xcode-original-a)\"/><path fill=\"#FFF\" d=\"M90.5 19.2H37.4c-10.1 0-18.3 8.2-18.3 18.3v53.1c0 10.1 8.2 18.3 18.3 18.3h53.1c10.1 0 18.3-8.2 18.3-18.3V37.4c0-10.1-8.2-18.2-18.3-18.2zm16.8 71.6c0 9.2-7.4 16.6-16.6 16.6H37.2c-9.1 0-16.6-7.4-16.6-16.6V37.2c0-9.2 7.4-16.6 16.6-16.6h53.6c9.1 0 16.6 7.4 16.6 16.6v53.6z\"/><path d=\"M64.1 22.8c-22.6 0-41 18.4-41 41s18.4 41 41 41c22.7 0 41-18.4 41-41s-18.4-41-41-41zm0 81.4c-22.3 0-40.4-18.1-40.4-40.4s18.1-40.4 40.4-40.4c22.3 0 40.4 18.1 40.4 40.4s-18.1 40.4-40.4 40.4z\" fill=\"#69c5f3\"/><path d=\"M64.1 31.2c-18.1 0-32.7 14.6-32.7 32.7S46 96.5 64.1 96.5s32.7-14.6 32.7-32.7-14.7-32.6-32.7-32.6zm0 64.6c-17.7 0-32-14.3-32-32s14.3-32 32-32 32 14.3 32 32-14.4 32-32 32z\" fill=\"#68c5f4\"/><path fill=\"#FFF\" d=\"M32.8 71.3h62.4c2.6 0 4.6 2.1 4.6 4.6 0 2.6-2.1 4.6-4.6 4.6H32.8c-2.6 0-4.6-2.1-4.6-4.6-.1-2.5 2-4.6 4.6-4.6z\"/><path d=\"M32.6 72.2h62.6c2 0 3.7 1.6 3.7 3.7v.1c0 2-1.6 3.7-3.7 3.7H32.6c-2 0-3.7-1.6-3.7-3.7v-.2c.1-2 1.7-3.6 3.7-3.6z\" fill=\"#0a93e9\"/><path d=\"M31.1 79.3h65.7l.5-.3H30.6l.5.3z\" fill=\"#1694ea\"/><path d=\"M29.6 78.1h68.6l.2-.3h-69l.2.3z\" fill=\"#319dec\"/><path d=\"M29 76.2h69.9v-.4H29v.4z\" fill=\"#65b1ee\"/><path d=\"M29.7 73.7h68.6l.1.2.1.2h-69l.1-.2.1-.2z\" fill=\"#8ec6f3\"/><path d=\"M31.2 72.5h65.6l.3.1.3.2H30.6l.3-.2.3-.1z\" fill=\"#95caf3\"/><linearGradient id=\"xcode-original-b\" gradientUnits=\"userSpaceOnUse\" x1=\"94.037\" y1=\"79.666\" x2=\"94.037\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M93.4 72.2h-.5s1.7 1.2 1.7 3.9c0 2.5-1.7 3.6-1.7 3.6h.5s1.7-.8 1.7-3.6c0-3-1.7-3.9-1.7-3.9z\" fill=\"url(#xcode-original-b)\"/><linearGradient id=\"xcode-original-c\" gradientUnits=\"userSpaceOnUse\" x1=\"89.042\" y1=\"79.666\" x2=\"89.042\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M88.6 72.2h-.5s1.5 1.4 1.5 3.9c0 2.2-1.5 3.6-1.5 3.6h.5s1.5-1.1 1.5-3.6c-.1-2.7-1.5-3.9-1.5-3.9z\" fill=\"url(#xcode-original-c)\"/><linearGradient id=\"xcode-original-d\" gradientUnits=\"userSpaceOnUse\" x1=\"63.947\" y1=\"79.666\" x2=\"63.947\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M63.7 72.2h.5v7.5h-.5v-7.5z\" fill=\"url(#xcode-original-d)\"/><linearGradient id=\"xcode-original-e\" gradientUnits=\"userSpaceOnUse\" x1=\"58.952\" y1=\"79.666\" x2=\"58.952\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M58.8 72.2h.5s-.2 1.9-.2 3.9c0 1.8.2 3.6.2 3.6h-.5s-.2-1.8-.2-3.6c0-2 .2-3.9.2-3.9z\" fill=\"url(#xcode-original-e)\"/><linearGradient id=\"xcode-original-f\" gradientUnits=\"userSpaceOnUse\" x1=\"53.958\" y1=\"79.666\" x2=\"53.958\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M54 72.2h.5s-.5 1.9-.5 3.9c0 1.8.5 3.6.5 3.6H54s-.5-1.8-.5-3.6c0-2 .5-3.9.5-3.9z\" fill=\"url(#xcode-original-f)\"/><linearGradient id=\"xcode-original-g\" gradientUnits=\"userSpaceOnUse\" x1=\"48.963\" y1=\"79.666\" x2=\"48.963\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M49.1 72.2h.5s-.7 1.9-.7 3.9c0 1.8.7 3.6.7 3.6h-.5s-.7-1.8-.7-3.6c0-2 .7-3.9.7-3.9z\" fill=\"url(#xcode-original-g)\"/><linearGradient id=\"xcode-original-h\" gradientUnits=\"userSpaceOnUse\" x1=\"43.968\" y1=\"79.666\" x2=\"43.968\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M44.2 72.2h.5s-1 1.6-1 3.9c0 2 1 3.6 1 3.6h-.5s-1-1.6-1-3.6c0-2.3 1-3.9 1-3.9z\" fill=\"url(#xcode-original-h)\"/><linearGradient id=\"xcode-original-i\" gradientUnits=\"userSpaceOnUse\" x1=\"38.852\" y1=\"79.666\" x2=\"38.852\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M39.3 72.2h.5s-1.5 1.4-1.5 3.9c0 2.2 1.5 3.6 1.5 3.6h-.5s-1.5-1.1-1.5-3.6c.1-2.7 1.5-3.9 1.5-3.9z\" fill=\"url(#xcode-original-i)\"/><linearGradient id=\"xcode-original-j\" gradientUnits=\"userSpaceOnUse\" x1=\"33.857\" y1=\"79.666\" x2=\"33.857\" y2=\"72.184\"><stop offset=\"0\" stop-color=\"#1492e7\"/><stop offset=\"1\" stop-color=\"#dbedfb\"/></linearGradient><path d=\"M34.5 72.2h.5s-1.7 1.2-1.7 3.9c0 2.5 1.7 3.6 1.7 3.6h-.5s-1.7-.8-1.7-3.6c0-3 1.7-3.9 1.7-3.9z\" fill=\"url(#xcode-original-j)\"/><path fill=\"#FFF\" d=\"M62 34.1l31.2 54c1.3 2.2.5 5-1.7 6.3-2.2 1.3-5 .5-6.3-1.7L54 38.7c-1.3-2.2-.5-5 1.7-6.3 2.2-1.3 5-.5 6.3 1.7z\"/><linearGradient id=\"xcode-original-k\" gradientUnits=\"userSpaceOnUse\" x1=\"73.58\" y1=\"94.25\" x2=\"73.58\" y2=\"32.642\"><stop offset=\"0\" stop-color=\"#1285e7\"/><stop offset=\"1\" stop-color=\"#00b5ef\"/></linearGradient><path d=\"M61.2 34.5l31.3 54.2c1 1.7.4 4-1.3 5l-.2.1c-1.7 1-4 .4-5-1.3L54.7 38.2c-1-1.7-.4-4 1.3-5l.1-.1c1.8-1 4.1-.4 5.1 1.4z\" fill=\"url(#xcode-original-k)\"/><linearGradient id=\"xcode-original-l\" gradientUnits=\"userSpaceOnUse\" x1=\"87.464\" y1=\"93.978\" x2=\"54.081\" y2=\"36.156\"><stop offset=\"0\" stop-color=\"#2b90e7\"/><stop offset=\"1\" stop-color=\"#00b6ef\"/></linearGradient><path d=\"M54.2 36.7L87 93.6l.2.1.2.1.2.1-33.4-57.8v.6z\" fill=\"url(#xcode-original-l)\"/><linearGradient id=\"xcode-original-m\" gradientUnits=\"userSpaceOnUse\" x1=\"89.073\" y1=\"94.327\" x2=\"54.583\" y2=\"34.589\"><stop offset=\"0\" stop-color=\"#3795ea\"/><stop offset=\"1\" stop-color=\"#49c4f2\"/></linearGradient><path d=\"M54.5 34.8l34.3 59.4h.4L54.7 34.5l-.1.2-.1.1z\" fill=\"url(#xcode-original-m)\"/><linearGradient id=\"xcode-original-n\" gradientUnits=\"userSpaceOnUse\" x1=\"91.026\" y1=\"93.735\" x2=\"56.072\" y2=\"33.193\"><stop offset=\"0\" stop-color=\"#3696ea\"/><stop offset=\"1\" stop-color=\"#90d9f6\"/></linearGradient><path d=\"M55.9 33.3l35 60.5.3-.2-35-60.5-.3.2z\" fill=\"url(#xcode-original-n)\"/><linearGradient id=\"xcode-original-o\" gradientUnits=\"userSpaceOnUse\" x1=\"92.582\" y1=\"92.332\" x2=\"58.065\" y2=\"32.547\"><stop offset=\"0\" stop-color=\"#3097ea\"/><stop offset=\"1\" stop-color=\"#b5e5f9\"/></linearGradient><path d=\"M58.4 32.7L92.6 92l-.1.2-.1.2-34.5-59.8h.2l.3.1z\" fill=\"url(#xcode-original-o)\"/><linearGradient id=\"xcode-original-p\" gradientUnits=\"userSpaceOnUse\" x1=\"93.083\" y1=\"90.686\" x2=\"59.741\" y2=\"32.936\"><stop offset=\"0\" stop-color=\"#3a98ea\"/><stop offset=\"1\" stop-color=\"#bce7fa\"/></linearGradient><path d=\"M60.2 33.3L93 90.1v.6L59.6 33l.2.1.2.1.2.1z\" fill=\"url(#xcode-original-p)\"/><path fill=\"#3c98ea\" d=\"M91.5 86.9l-.2-.4s-.2 2-2.4 3.4c-2.1 1.3-4 .4-4 .4l.2.4s1.6 1.1 4-.4c2.4-1.4 2.4-3.4 2.4-3.4zM89 82.7l-.2-.4s-.5 2-2.6 3.2c-1.9 1.2-3.8.6-3.8.6l.2.4s1.7.7 3.9-.6c2.2-1.3 2.5-3.2 2.5-3.2z\"/><path d=\"M86.6 78.5l-.2-.4s-.9 1.7-2.8 2.8c-1.7 1-3.6 1-3.6 1l.2.4s1.8 0 3.6-1c1.9-1.1 2.8-2.8 2.8-2.8z\" fill=\"#4ca4ed\"/><path d=\"M84.2 74.3l-.2-.4s-1.3 1.7-3 2.6c-1.6.9-3.5 1.2-3.5 1.2l.2.4s1.9-.3 3.5-1.2c1.6-.9 3-2.6 3-2.6z\" fill=\"#4da7ee\"/><linearGradient id=\"xcode-original-q\" gradientUnits=\"userSpaceOnUse\" x1=\"67.981\" y1=\"61.226\" x2=\"74.457\" y2=\"57.487\"><stop offset=\"0\" stop-color=\"#00a4ec\"/><stop offset=\"1\" stop-color=\"#b9dff6\"/></linearGradient><path d=\"M74.3 57.3l.2.4s-1.7.8-3.4 1.7c-1.6.9-3 2.1-3 2.1l-.2-.4s1.5-1.2 3-2.1c1.7-.9 3.4-1.7 3.4-1.7z\" fill=\"url(#xcode-original-q)\"/><linearGradient id=\"xcode-original-r\" gradientUnits=\"userSpaceOnUse\" x1=\"65.487\" y1=\"56.906\" x2=\"71.962\" y2=\"53.167\"><stop offset=\"0\" stop-color=\"#00a4ec\"/><stop offset=\"1\" stop-color=\"#b9dff6\"/></linearGradient><path d=\"M71.9 53.1l.2.4s-1.9.6-3.5 1.6c-1.6.9-2.9 2.3-2.9 2.3l-.2-.4s1.3-1.4 2.9-2.3c1.6-1.1 3.5-1.6 3.5-1.6z\" fill=\"url(#xcode-original-r)\"/><path d=\"M67.4 49.8c1.3-.4 2.3-.6 2.3-.6l-.2-.4s-.9.1-1.9.5c-.6.2-.7.7-.2.5z\" fill=\"#9dd4f7\"/><linearGradient id=\"xcode-original-s\" gradientUnits=\"userSpaceOnUse\" x1=\"57.93\" y1=\"43.819\" x2=\"64.364\" y2=\"40.105\"><stop offset=\"0\" stop-color=\"#00b4ef\"/><stop offset=\"1\" stop-color=\"#c3e9fa\"/></linearGradient><path d=\"M64.6 40.5l.2.4s-1.9-.5-4.1.7c-1.9 1.2-2.3 3.1-2.3 3.1l-.2-.4s.2-1.7 2.3-3c2.2-1.4 4.1-.8 4.1-.8z\" fill=\"url(#xcode-original-s)\"/><linearGradient id=\"xcode-original-t\" gradientUnits=\"userSpaceOnUse\" x1=\"55.424\" y1=\"39.477\" x2=\"61.9\" y2=\"35.738\"><stop offset=\"0\" stop-color=\"#00b4ef\"/><stop offset=\"1\" stop-color=\"#c3e9fa\"/></linearGradient><path d=\"M62.2 36.2l.3.4s-2-.8-4.3.5C56 38.5 56 40.4 56 40.4l-.3-.4s-.2-1.7 2.2-3.2c2.5-1.5 4.3-.6 4.3-.6z\" fill=\"url(#xcode-original-t)\"/><path fill=\"#FFF\" d=\"M55.5 71.3c8.7-15 18.7-32.4 18.7-32.4 1.3-2.2.5-5-1.7-6.3-2.2-1.3-5-.5-6.3 1.7 0 0-12.2 21.2-21.4 37h10.7zm-5.4 9.2C45.9 87.7 43 92.9 43 92.9c-1.3 2.2-4.1 3-6.3 1.7s-3-4.1-1.7-6.3c0 0 1.7-3.1 4.4-7.7 3.4-.1 9.6-.1 10.7-.1z\"/><linearGradient id=\"xcode-original-u\" gradientUnits=\"userSpaceOnUse\" x1=\"54.566\" y1=\"94.401\" x2=\"54.566\" y2=\"32.794\"><stop offset=\"0\" stop-color=\"#1285e7\"/><stop offset=\"1\" stop-color=\"#00b5ef\"/></linearGradient><path d=\"M54.4 71.3c8.8-15.2 19-32.9 19-32.9 1-1.7.4-4-1.3-5l-.1-.1c-1.7-1-4-.4-5 1.3 0 0-12 20.8-21.2 36.7h8.6zm-5.3 9.2c-4 7-6.9 12-6.9 12-1 1.7-3.2 2.3-5 1.3H37c-1.7-1-2.3-3.2-1.3-5 0 0 1.9-3.3 4.8-8.3h8.6z\" fill=\"url(#xcode-original-u)\"/><linearGradient id=\"xcode-original-v\" gradientUnits=\"userSpaceOnUse\" x1=\"40.681\" y1=\"94.131\" x2=\"74.064\" y2=\"36.311\"><stop offset=\"0\" stop-color=\"#3194e9\"/><stop offset=\"1\" stop-color=\"#71cff4\"/></linearGradient><path d=\"M54.1 71.3L74 36.9v-.6s-11 19.1-20.2 35h.3zm-5.4 9.2l-7.6 13.2-.3.2-.3.1s3.4-5.9 7.8-13.5h.4z\" fill=\"url(#xcode-original-v)\"/><linearGradient id=\"xcode-original-w\" gradientUnits=\"userSpaceOnUse\" x1=\"39.063\" y1=\"94.482\" x2=\"73.557\" y2=\"34.736\"><stop offset=\"0\" stop-color=\"#5aa6ec\"/><stop offset=\"1\" stop-color=\"#a2def8\"/></linearGradient><path d=\"M52.6 71.3l21-36.3-.1-.2-.1-.2S61.9 54.5 52.3 71.2l.3.1zm-5.3 9.2l-8 13.8h-.4s3.4-5.9 8-13.9c.2.1.4.1.4.1z\" fill=\"url(#xcode-original-w)\"/><linearGradient id=\"xcode-original-x\" gradientUnits=\"userSpaceOnUse\" x1=\"37.118\" y1=\"93.885\" x2=\"72.072\" y2=\"33.343\"><stop offset=\"0\" stop-color=\"#66abee\"/><stop offset=\"1\" stop-color=\"#bee8fa\"/></linearGradient><path d=\"M50.4 71.3c9.9-17.1 21.8-37.8 21.8-37.8l-.3-.2-22 38h.5zM45 80.6C40.6 88.3 37.3 94 37.3 94l-.3-.2s3.2-5.6 7.6-13.2c.2-.1.1-.1.4 0z\" fill=\"url(#xcode-original-x)\"/><linearGradient id=\"xcode-original-y\" gradientUnits=\"userSpaceOnUse\" x1=\"35.568\" y1=\"92.482\" x2=\"70.085\" y2=\"32.697\"><stop offset=\"0\" stop-color=\"#7bb6f0\"/><stop offset=\"1\" stop-color=\"#b1e3f9\"/></linearGradient><path d=\"M48 71.3c9.9-17.1 22.2-38.5 22.2-38.5h-.4S57.5 54.1 47.6 71.3h.4zm-5.8 9.2c-4 6.9-6.7 11.6-6.7 11.6l.1.2.1.2s2.9-5 7-12h-.5z\" fill=\"url(#xcode-original-y)\"/><linearGradient id=\"xcode-original-z\" gradientUnits=\"userSpaceOnUse\" x1=\"35.056\" y1=\"90.872\" x2=\"68.415\" y2=\"33.092\"><stop offset=\"0\" stop-color=\"#5aa6ec\"/><stop offset=\"1\" stop-color=\"#afe3f9\"/></linearGradient><path d=\"M46.5 71.3l22-38.1-.2.1-.2.1-.1.1S55.8 54.6 46.2 71.3h.3zm-5.3 9.2c-3.5 6.1-6 10.4-6 10.4v-.8s2.2-3.8 5.6-9.7c.2.1.2.1.4.1z\" fill=\"url(#xcode-original-z)\"/><linearGradient id=\"xcode-original-A\" gradientUnits=\"userSpaceOnUse\" x1=\"66.362\" y1=\"35.689\" x2=\"72.838\" y2=\"39.428\"><stop offset=\"0\" stop-color=\"#c1e7fa\"/><stop offset=\"1\" stop-color=\"#89d4f5\"/></linearGradient><path d=\"M66 36.2l-.2.4s1.8-.9 4.2.4c2.2 1.2 2.3 3.3 2.3 3.3l.2-.4s.2-1.9-2.3-3.3-4.2-.4-4.2-.4z\" fill=\"url(#xcode-original-A)\"/><linearGradient id=\"xcode-original-B\" gradientUnits=\"userSpaceOnUse\" x1=\"63.856\" y1=\"40.03\" x2=\"70.332\" y2=\"43.768\"><stop offset=\"0\" stop-color=\"#c1e7fa\"/><stop offset=\"1\" stop-color=\"#89d4f5\"/></linearGradient><path d=\"M63.6 40.5l-.2.4s2-.6 4.1.6c2 1.1 2.4 3 2.4 3l.2-.4s-.2-1.8-2.4-3c-2.3-1.3-4.1-.6-4.1-.6z\" fill=\"url(#xcode-original-B)\"/><linearGradient id=\"xcode-original-C\" gradientUnits=\"userSpaceOnUse\" x1=\"61.273\" y1=\"44.505\" x2=\"67.748\" y2=\"48.243\"><stop offset=\"0\" stop-color=\"#c1e7fa\"/><stop offset=\"1\" stop-color=\"#89d4f5\"/></linearGradient><path d=\"M61.1 44.7l-.2.4s1.8-.1 3.8 1.1c1.8 1 2.7 2.6 2.7 2.6l.2-.4s-.9-1.6-2.7-2.6c-1.9-1.1-3.8-1.1-3.8-1.1z\" fill=\"url(#xcode-original-C)\"/><linearGradient id=\"xcode-original-D\" gradientUnits=\"userSpaceOnUse\" x1=\"58.761\" y1=\"48.855\" x2=\"65.236\" y2=\"52.594\"><stop offset=\"0\" stop-color=\"#b0dff8\"/><stop offset=\"1\" stop-color=\"#52bdf2\"/></linearGradient><path d=\"M58.7 49l-.2.4s2 .3 3.7 1.3c1.6.9 2.8 2.4 2.8 2.4l.2-.4s-1.2-1.5-2.8-2.4c-1.7-1-3.7-1.3-3.7-1.3z\" fill=\"url(#xcode-original-D)\"/><linearGradient id=\"xcode-original-E\" gradientUnits=\"userSpaceOnUse\" x1=\"56.25\" y1=\"53.204\" x2=\"62.727\" y2=\"56.943\"><stop offset=\"0\" stop-color=\"#b4def8\"/><stop offset=\"1\" stop-color=\"#4eb5f0\"/></linearGradient><path d=\"M56.2 53.2l-.2.4s1.9.5 3.6 1.5c1.6.9 2.9 2.2 2.9 2.2l.2-.4s-1.3-1.3-2.9-2.2c-1.6-.9-3.6-1.5-3.6-1.5z\" fill=\"url(#xcode-original-E)\"/><linearGradient id=\"xcode-original-F\" gradientUnits=\"userSpaceOnUse\" x1=\"53.74\" y1=\"57.553\" x2=\"60.215\" y2=\"61.291\"><stop offset=\"0\" stop-color=\"#b4def8\"/><stop offset=\"1\" stop-color=\"#4eb5f0\"/></linearGradient><path d=\"M53.8 57.4l-.3.4s1.8.7 3.5 1.7c1.6.9 3 2 3 2l.2-.4s-1.4-1.1-3-2c-1.6-.9-3.4-1.7-3.4-1.7z\" fill=\"url(#xcode-original-F)\"/><linearGradient id=\"xcode-original-G\" gradientUnits=\"userSpaceOnUse\" x1=\"51.239\" y1=\"61.886\" x2=\"57.713\" y2=\"65.624\"><stop offset=\"0\" stop-color=\"#b5ddf8\"/><stop offset=\"1\" stop-color=\"#46aeee\"/></linearGradient><path d=\"M51.1 62.1l.2-.4 6.5 3.7-.2.4-6.5-3.7z\" fill=\"url(#xcode-original-G)\"/><linearGradient id=\"xcode-original-H\" gradientUnits=\"userSpaceOnUse\" x1=\"48.735\" y1=\"66.22\" x2=\"55.211\" y2=\"69.959\"><stop offset=\"0\" stop-color=\"#96cef4\"/><stop offset=\"1\" stop-color=\"#46aaee\"/></linearGradient><path d=\"M48.7 66.4l.2-.4s1.6 1.2 3.3 2.1c1.6.9 3.2 1.6 3.2 1.6l-.2.3s-1.7-.7-3.3-1.6c-1.7-.9-3.2-2-3.2-2z\" fill=\"url(#xcode-original-H)\"/><path d=\"M47.1 71.3c-.5-.4-.8-.7-.8-.7l.2-.4s.6.5 1.4 1.1h-.8z\" fill=\"#73b9f1\"/><linearGradient id=\"xcode-original-I\" gradientUnits=\"userSpaceOnUse\" x1=\"42.719\" y1=\"80.135\" x2=\"47.681\" y2=\"83\"><stop offset=\"0\" stop-color=\"#8fc1f2\"/><stop offset=\"1\" stop-color=\"#3193ea\"/></linearGradient><path d=\"M43.2 80.5c.4.3.8.6 1.3.9 1.8 1 3.6.9 3.6.9l-.2.4s-1.8.1-3.6-.9c-.7-.4-1.3-.9-1.7-1.3h.6z\" fill=\"url(#xcode-original-I)\"/><linearGradient id=\"xcode-original-J\" gradientUnits=\"userSpaceOnUse\" x1=\"38.634\" y1=\"83.717\" x2=\"45.11\" y2=\"87.456\"><stop offset=\"0\" stop-color=\"#8fc1f2\"/><stop offset=\"1\" stop-color=\"#3193ea\"/></linearGradient><path d=\"M38.9 83.3l.2-.4s.5 2 2.7 3.2c2 1.1 3.8.5 3.8.5l-.2.4s-1.6.7-3.8-.5c-2.3-1.3-2.7-3.2-2.7-3.2z\" fill=\"url(#xcode-original-J)\"/><linearGradient id=\"xcode-original-K\" gradientUnits=\"userSpaceOnUse\" x1=\"36.124\" y1=\"88.063\" x2=\"42.599\" y2=\"91.802\"><stop offset=\"0\" stop-color=\"#8fc1f2\"/><stop offset=\"1\" stop-color=\"#3193ea\"/></linearGradient><path d=\"M36.4 87.6l.2-.4s.2 2.1 2.6 3.4c2.2 1.2 3.9.3 3.9.3l-.3.4s-1.5 1.1-3.9-.3c-2.5-1.4-2.5-3.4-2.5-3.4z\" fill=\"url(#xcode-original-K)\"/><linearGradient id=\"xcode-original-L\" gradientUnits=\"userSpaceOnUse\" x1=\"76.722\" y1=\"64.933\" x2=\"89.179\" y2=\"71.008\"><stop offset=\".001\"/><stop offset=\"1\" stop-opacity=\"0\"/></linearGradient><path d=\"M68.8 114.2l42.8-89.9-10.8-5.1-44.6 93.5s1.4.7 3.2 1.5h9.4z\" fill=\"url(#xcode-original-L)\"/><radialGradient id=\"xcode-original-M\" cx=\"95.237\" cy=\"25.132\" r=\"16.181\" fx=\"79.585\" fy=\"25.974\" gradientTransform=\"matrix(-.4494 .8933 -1.5457 -.7777 176.886 -40.4)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\"0\"/><stop offset=\"1\" stop-opacity=\"0\"/></radialGradient><path d=\"M94.1 13.8l20 9.5V52C107.2 48.7 61 26.7 61 26.7s3.2-6.7 6.2-12.9h26.9z\" fill=\"url(#xcode-original-M)\"/><radialGradient id=\"xcode-original-N\" cx=\"51.211\" cy=\"114.953\" r=\"7.901\" fx=\"51.196\" fy=\"117.292\" gradientTransform=\"matrix(.8979 .4402 -.2506 .5111 34.032 33.662)\" gradientUnits=\"userSpaceOnUse\"><stop offset=\".417\" stop-color=\"#0c0c12\"/><stop offset=\"1\" stop-color=\"#3d4651\"/></radialGradient><path d=\"M44.5 110.2c-.3.6-.8 1.3-.7 2.4.1 4.1 6.8 7.9 10.7 7.9 2.7 0 3.6-1.1 4.6-3.1s-13.5-9.6-14.6-7.2z\" fill=\"url(#xcode-original-N)\"/><linearGradient id=\"xcode-original-O\" gradientUnits=\"userSpaceOnUse\" x1=\"84.758\" y1=\"39.174\" x2=\"94.522\" y2=\"44.149\"><stop offset=\"0\" stop-color=\"#344351\"/><stop offset=\".1\" stop-color=\"#9697a0\"/><stop offset=\".181\" stop-color=\"#8b8c95\"/><stop offset=\".351\" stop-color=\"#787a83\"/><stop offset=\".47\" stop-color=\"#71747d\"/><stop offset=\".591\" stop-color=\"#777982\"/><stop offset=\".749\" stop-color=\"#87898f\"/><stop offset=\".8\" stop-color=\"#8e8f94\"/><stop offset=\".849\" stop-color=\"#3d3b42\"/><stop offset=\".9\" stop-color=\"#606e84\"/></linearGradient><path d=\"M90.6 25.1s10.3 2.5 11.1 3.2-1.3 4.7-1.7 5.3c-3.3 4-13.6 26.1-13.6 26.1l-9.5-5.4s8.5-15.8 11.5-21.4c1.9-3.8 2.2-7.8 2.2-7.8z\" fill=\"url(#xcode-original-O)\"/><linearGradient id=\"xcode-original-P\" gradientUnits=\"userSpaceOnUse\" x1=\"117.884\" y1=\"29.257\" x2=\"106.863\" y2=\"14.364\"><stop offset=\".27\" stop-color=\"#262b33\"/><stop offset=\".45\" stop-color=\"#74747e\"/><stop offset=\".54\" stop-color=\"#b0b0bc\"/><stop offset=\".73\" stop-color=\"#74747e\"/></linearGradient><path d=\"M114.4 19.9c1.8 1.3 4.2 1 6.1.7 1.3-.2-.7 1.7-2.9 6.1s-2.1 4.7-2.4 4.4c-.3-.3-10.2-5.9-9.9-6.4.4-.5 2-11.4 2.8-11.1 2.9.7 3.4 4.2 6.3 6.3z\" fill=\"url(#xcode-original-P)\"/><linearGradient id=\"xcode-original-Q\" gradientUnits=\"userSpaceOnUse\" x1=\"98.542\" y1=\"30.424\" x2=\"114.815\" y2=\"28.322\"><stop offset=\".14\" stop-color=\"#606e84\"/><stop offset=\".4\" stop-color=\"#9899a5\"/><stop offset=\".73\" stop-color=\"#475768\"/><stop offset=\".92\" stop-color=\"#262b33\"/></linearGradient><path d=\"M99 32.2c.7-1.1 3.9-7.9 9-7.9 2.3 0 6.7 5.8 7.1 6.6.3.7-.7 3.5-1.2 2.2-.6-1.5-3.1-4.7-5.8-4.7s-6.4 3.1-7.3 4.2c-.9 1-2.5.7-1.8-.4z\" fill=\"url(#xcode-original-Q)\"/><linearGradient id=\"xcode-original-R\" gradientUnits=\"userSpaceOnUse\" x1=\"106.128\" y1=\"31.808\" x2=\"104.549\" y2=\"22.854\"><stop offset=\"0\" stop-color=\"#101215\" stop-opacity=\".1\"/><stop offset=\".46\" stop-color=\"#101215\" stop-opacity=\".7\"/><stop offset=\".7\" stop-color=\"#474951\"/><stop offset=\".91\" stop-color=\"#7b7d88\"/></linearGradient><path d=\"M98.8 31.8c.5-.8 2.8-4.3 3.9-5.4s3.9-4 6.3-4.4c2.4-.4 4.9 4.5 4.1 5.5-.6.7-1.6-.1-2.8-1.1-1.2-.9-2-2.7-5.8.2-1.3 1-2.6 1.8-5.6 6.1-.8 1.1-.6-.1-.1-.9z\" fill=\"url(#xcode-original-R)\"/><linearGradient id=\"xcode-original-S\" gradientUnits=\"userSpaceOnUse\" x1=\"58.131\" y1=\"81.721\" x2=\"73.237\" y2=\"89.154\"><stop offset=\".115\" stop-color=\"#2c3952\"/><stop offset=\".374\" stop-color=\"#3d414e\"/><stop offset=\".55\" stop-color=\"#474a54\"/><stop offset=\".754\" stop-color=\"#4e5057\"/><stop offset=\".892\" stop-color=\"#323945\"/><stop offset=\"1\" stop-color=\"#143052\"/></linearGradient><path d=\"M86.4 61c.4-.8.9-2-.2-2.9-1.2-.9-6.8-3.9-7.8-4.1-1-.2-1.8 0-2.2.7-.4.7-31.1 53.3-31.7 54.8-.6 1.5-.7 2.6.2 2.9.9.3 11.2 5.2 12.2 6.3 1 1.1 1.5-.1 1.9-.7 1.9-2.4 27.1-56.2 27.6-57z\" fill=\"url(#xcode-original-S)\"/><linearGradient id=\"xcode-original-T\" gradientUnits=\"userSpaceOnUse\" x1=\"81.508\" y1=\"31.679\" x2=\"93.19\" y2=\"6.047\"><stop offset=\".118\" stop-color=\"#6d7078\" stop-opacity=\"0\"/><stop offset=\".2\" stop-color=\"#6d7078\" stop-opacity=\".7\"/><stop offset=\".34\" stop-color=\"#35363a\"/><stop offset=\".374\" stop-color=\"#1d1f22\"/><stop offset=\".4\" stop-color=\"#101215\"/><stop offset=\".5\" stop-color=\"#16171a\"/><stop offset=\".56\" stop-color=\"#292a2e\"/><stop offset=\".688\" stop-color=\"#4b4d51\"/><stop offset=\".807\" stop-color=\"#63666b\"/><stop offset=\".915\" stop-color=\"#72757b\"/><stop offset=\"1\" stop-color=\"#777a80\"/></linearGradient><path d=\"M99.5 31.6c.5-.7 1.7-2.7 3.2-4.5 1-1.2 6.4-3.8 7.6-8 .7-2.3-.4-4.6-1.9-5.6-5.1-3.1-13.9-8-26.8-8-8.7 0-12.4 2.9-12.4 2.9h4.4l15.3 6 1.9 8s.2 2.7-.7 5.8c-.6 2.5-.8 4-1.7 6.5.7.3 2.3-.8 4.1-.3 1.6.4 2.6 2.6 3.7 1.3 1.9-2.5 2.5-3 3.3-4.1z\" fill=\"url(#xcode-original-T)\"/><linearGradient id=\"xcode-original-U\" gradientUnits=\"userSpaceOnUse\" x1=\"69.064\" y1=\"16.837\" x2=\"91.026\" y2=\"16.837\"><stop offset=\"0\" stop-color=\"#4a4d56\"/><stop offset=\"1\" stop-color=\"#29292d\"/></linearGradient><path d=\"M90.5 25.4C89.7 18 87.9 11 69.1 11.1c1.2-1.2 4.1-2.4 4.1-2.4l-4.1-.3s.6-.5 1.8-.6c11-.9 20.8 1.4 20.1 15.7-.1 2.3-.3 3.3-.5 1.9z\" fill=\"url(#xcode-original-U)\"/><linearGradient id=\"xcode-original-V\" gradientUnits=\"userSpaceOnUse\" x1=\"69.064\" y1=\"11.697\" x2=\"88.054\" y2=\"11.697\"><stop offset=\"0\" stop-color=\"#767880\"/><stop offset=\".41\" stop-color=\"#0c0a0b\"/></linearGradient><path d=\"M69.1 11.1c1.3-.5 3.1-.8 6.5-.6 4.2.2 9.5 1.8 11.7 3.8 1.1 1 1 .2-.2-1.1-3.1-3.6-7.8-4.4-13.9-4.5-.7-.1-3 1.2-4.1 2.4z\" fill=\"url(#xcode-original-V)\"/><linearGradient id=\"xcode-original-W\" gradientUnits=\"userSpaceOnUse\" x1=\"116.332\" y1=\"34.756\" x2=\"123.707\" y2=\"21.982\"><stop offset=\"0\" stop-color=\"#858997\"/><stop offset=\".23\" stop-color=\"#244668\"/><stop offset=\".282\" stop-color=\"#1a3249\"/><stop offset=\".4\" stop-color=\"#040506\"/><stop offset=\".464\" stop-color=\"#313236\"/><stop offset=\".546\" stop-color=\"#65656e\"/><stop offset=\".607\" stop-color=\"#868691\"/><stop offset=\".64\" stop-color=\"#92929e\"/></linearGradient><path d=\"M120.7 20.6l5.5 2.8s-2.1 2.8-3.8 6c-1.8 3.4-3 7.1-3 7.1l-5.3-3.2s1.3-3.6 3.2-7.1c1.5-2.9 3.4-5.6 3.4-5.6z\" fill=\"url(#xcode-original-W)\"/><path d=\"M126.2 23.4c.4.2-.9 3.3-2.8 6.9-1.9 3.6-3.7 6.4-4 6.2-.4-.2.9-3.3 2.8-6.9 1.8-3.6 3.6-6.4 4-6.2z\" fill=\"#bfc0d0\"/></svg>","app-zedindustries":"<svg role=\"img\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M2.25 1.5a.75.75 0 0 0-.75.75v16.5H0V2.25A2.25 2.25 0 0 1 2.25 0h20.095c1.002 0 1.504 1.212.795 1.92L10.764 14.298h3.486V12.75h1.5v1.922a1.125 1.125 0 0 1-1.125 1.125H9.264l-2.578 2.578h11.689V9h1.5v9.375a1.5 1.5 0 0 1-1.5 1.5H5.185L2.562 22.5H21.75a.75.75 0 0 0 .75-.75V5.25H24v16.5A2.25 2.25 0 0 1 21.75 24H1.655C.653 24 .151 22.788.86 22.08L13.19 9.75H9.75v1.5h-1.5V9.375A1.125 1.125 0 0 1 9.375 8.25h5.314l2.625-2.625H5.625V15h-1.5V5.625a1.5 1.5 0 0 1 1.5-1.5h13.19L21.438 1.5z\"/></svg>","tabler-alert-triangle":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M12 9v4\" /> <path d=\"M10.363 3.591l-8.106 13.534a1.914 1.914 0 0 0 1.636 2.871h16.214a1.914 1.914 0 0 0 1.636 -2.87l-8.106 -13.536a1.914 1.914 0 0 0 -3.274 0z\" /> <path d=\"M12 16h.01\" /> </svg>","tabler-check":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M5 12l5 5l10 -10\" /> </svg>","tabler-chevron-down":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M6 9l6 6l6 -6\" /> </svg>","tabler-chevron-right":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M9 6l6 6l-6 6\" /> </svg>","tabler-chevron-up":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M6 15l6 -6l6 6\" /> </svg>","tabler-copy":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M7 7m0 2.667a2.667 2.667 0 0 1 2.667 -2.667h8.666a2.667 2.667 0 0 1 2.667 2.667v8.666a2.667 2.667 0 0 1 -2.667 2.667h-8.666a2.667 2.667 0 0 1 -2.667 -2.667z\" /> <path d=\"M4.012 16.737a2.005 2.005 0 0 1 -1.012 -1.737v-10c0 -1.1 .9 -2 2 -2h10c.75 0 1.158 .385 1.5 1\" /> </svg>","tabler-dots":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M5 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M12 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> <path d=\"M19 12m-1 0a1 1 0 1 0 2 0a1 1 0 1 0 -2 0\" /> </svg>","tabler-external-link":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M12 6h-6a2 2 0 0 0 -2 2v10a2 2 0 0 0 2 2h10a2 2 0 0 0 2 -2v-6\" /> <path d=\"M11 13l9 -9\" /> <path d=\"M15 4h5v5\" /> </svg>","tabler-filter":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M4 4h16v2.172a2 2 0 0 1 -.586 1.414l-4.414 4.414v7l-6 2v-8.5l-4.48 -4.928a2 2 0 0 1 -.52 -1.345v-2.227\" /> </svg>","tabler-folder":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M5 4h4l3 3h7a2 2 0 0 1 2 2v8a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2v-11a2 2 0 0 1 2 -2\" /> </svg>","tabler-git-branch":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M7 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M7 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M17 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M7 8l0 8\" /> <path d=\"M9 18h6a2 2 0 0 0 2 -2v-5\" /> <path d=\"M14 14l3 -3l3 3\" /> </svg>","tabler-git-merge":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M7 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M7 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M17 12m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M7 8l0 8\" /> <path d=\"M7 8a4 4 0 0 0 4 4h4\" /> </svg>","tabler-git-pull-request":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M6 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M6 6m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M18 18m-2 0a2 2 0 1 0 4 0a2 2 0 1 0 -4 0\" /> <path d=\"M6 8l0 8\" /> <path d=\"M11 6h5a2 2 0 0 1 2 2v8\" /> <path d=\"M14 9l-3 -3l3 -3\" /> </svg>","tabler-layout-columns":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M4 6a2 2 0 0 1 2 -2h12a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-12a2 2 0 0 1 -2 -2l0 -12\" /> <path d=\"M12 4l0 16\" /> </svg>","tabler-list":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M9 6l11 0\" /> <path d=\"M9 12l11 0\" /> <path d=\"M9 18l11 0\" /> <path d=\"M5 6l0 .01\" /> <path d=\"M5 12l0 .01\" /> <path d=\"M5 18l0 .01\" /> </svg>","tabler-message":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M8 9h8\" /> <path d=\"M8 13h6\" /> <path d=\"M18 4a3 3 0 0 1 3 3v8a3 3 0 0 1 -3 3h-5l-5 3v-3h-2a3 3 0 0 1 -3 -3v-8a3 3 0 0 1 3 -3h12z\" /> </svg>","tabler-pin":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\" /> <path d=\"M15 4.5l-4 4l-4 1.5l-1.5 1.5l7 7l1.5 -1.5l1.5 -4l4 -4\" /> <path d=\"M9 15l-4.5 4.5\" /> <path d=\"M14.5 4l5.5 5.5\" /> </svg>","tabler-refresh":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M20 11a8.1 8.1 0 0 0 -15.5 -2m-.5 -4v4h4\" /> <path d=\"M4 13a8.1 8.1 0 0 0 15.5 2m.5 4v-4h-4\" /> </svg>","tabler-search":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M10 10m-7 0a7 7 0 1 0 14 0a7 7 0 1 0 -14 0\" /> <path d=\"M21 21l-6 -6\" /> </svg>","tabler-settings":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M10.325 4.317c.426 -1.756 2.924 -1.756 3.35 0a1.724 1.724 0 0 0 2.573 1.066c1.543 -.94 3.31 .826 2.37 2.37a1.724 1.724 0 0 0 1.065 2.572c1.756 .426 1.756 2.924 0 3.35a1.724 1.724 0 0 0 -1.066 2.573c.94 1.543 -.826 3.31 -2.37 2.37a1.724 1.724 0 0 0 -2.572 1.065c-.426 1.756 -2.924 1.756 -3.35 0a1.724 1.724 0 0 0 -2.573 -1.066c-1.543 .94 -3.31 -.826 -2.37 -2.37a1.724 1.724 0 0 0 -1.065 -2.572c-1.756 -.426 -1.756 -2.924 0 -3.35a1.724 1.724 0 0 0 1.066 -2.573c-.94 -1.543 .826 -3.31 2.37 -2.37c1 .608 2.296 .07 2.572 -1.065z\" /> <path d=\"M9 12a3 3 0 1 0 6 0a3 3 0 0 0 -6 0\" /> </svg>","tabler-terminal-2":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M8 9l3 3l-3 3\" /> <path d=\"M13 15l3 0\" /> <path d=\"M3 4m0 2a2 2 0 0 1 2 -2h14a2 2 0 0 1 2 2v12a2 2 0 0 1 -2 2h-14a2 2 0 0 1 -2 -2z\" /> </svg>","tabler-trash":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M4 7l16 0\" /> <path d=\"M10 11l0 6\" /> <path d=\"M14 11l0 6\" /> <path d=\"M5 7l1 12a2 2 0 0 0 2 2h8a2 2 0 0 0 2 -2l1 -12\" /> <path d=\"M9 7v-3a1 1 0 0 1 1 -1h4a1 1 0 0 1 1 1v3\" /> </svg>","tabler-upload":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M4 17v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2 -2v-2\" /> <path d=\"M7 9l5 -5l5 5\" /> <path d=\"M12 4l0 12\" /> </svg>","tabler-x":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 24 24\" fill=\"none\" stroke=\"currentColor\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\" > <path stroke=\"none\" d=\"M0 0h24v24H0z\" fill=\"none\"/> <path d=\"M18 6l-12 12\" /> <path d=\"M6 6l12 12\" /> </svg>","tool-antigravity":"<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><mask height=\"23\" id=\"lobe-icons-antigravity-0-_R_0_\" maskUnits=\"userSpaceOnUse\" width=\"24\" x=\"0\" y=\"1\"><path d=\"M21.751 22.607c1.34 1.005 3.35.335 1.508-1.508C17.73 15.74 18.904 1 12.037 1 5.17 1 6.342 15.74.815 21.1c-2.01 2.009.167 2.511 1.507 1.506 5.192-3.517 4.857-9.714 9.715-9.714 4.857 0 4.522 6.197 9.714 9.715z\" fill=\"#fff\"></path></mask><g mask=\"url(#lobe-icons-antigravity-0-_R_0_)\"><g filter=\"url(#lobe-icons-antigravity-1-_R_0_)\"><path d=\"M-1.018-3.992c-.408 3.591 2.686 6.89 6.91 7.37 4.225.48 7.98-2.043 8.387-5.633.408-3.59-2.686-6.89-6.91-7.37-4.225-.479-7.98 2.043-8.387 5.633z\" fill=\"#FFE432\"></path></g><g filter=\"url(#lobe-icons-antigravity-2-_R_0_)\"><path d=\"M15.269 7.747c1.058 4.557 5.691 7.374 10.348 6.293 4.657-1.082 7.575-5.653 6.516-10.21-1.058-4.556-5.691-7.374-10.348-6.292-4.657 1.082-7.575 5.653-6.516 10.21z\" fill=\"#FC413D\"></path></g><g filter=\"url(#lobe-icons-antigravity-3-_R_0_)\"><path d=\"M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804z\" fill=\"#00B95C\"></path></g><g filter=\"url(#lobe-icons-antigravity-4-_R_0_)\"><path d=\"M-12.443 10.804c1.338 4.703 7.36 7.11 13.453 5.378 6.092-1.733 9.947-6.95 8.61-11.652C8.282-.173 2.26-2.58-3.833-.848-9.925.884-13.78 6.1-12.443 10.804z\" fill=\"#00B95C\"></path></g><g filter=\"url(#lobe-icons-antigravity-5-_R_0_)\"><path d=\"M-7.608 14.703c3.352 3.424 9.126 3.208 12.896-.483 3.77-3.69 4.108-9.459.756-12.883C2.69-2.087-3.083-1.871-6.853 1.82c-3.77 3.69-4.108 9.458-.755 12.883z\" fill=\"#00B95C\"></path></g><g filter=\"url(#lobe-icons-antigravity-6-_R_0_)\"><path d=\"M9.932 27.617c1.04 4.482 5.384 7.303 9.7 6.3 4.316-1.002 6.971-5.448 5.93-9.93-1.04-4.483-5.384-7.304-9.7-6.301-4.316 1.002-6.971 5.448-5.93 9.93z\" fill=\"#3186FF\"></path></g><g filter=\"url(#lobe-icons-antigravity-7-_R_0_)\"><path d=\"M2.572-8.185C.392-3.329 2.778 2.472 7.9 4.771c5.122 2.3 11.042.227 13.222-4.63 2.18-4.855-.205-10.656-5.327-12.955-5.122-2.3-11.042-.227-13.222 4.63z\" fill=\"#FBBC04\"></path></g><g filter=\"url(#lobe-icons-antigravity-8-_R_0_)\"><path d=\"M-3.267 38.686c-5.277-2.072 3.742-19.117 5.984-24.83 2.243-5.712 8.34-8.664 13.616-6.592 5.278 2.071 11.533 13.482 9.29 19.195-2.242 5.713-23.613 14.298-28.89 12.227z\" fill=\"#3186FF\"></path></g><g filter=\"url(#lobe-icons-antigravity-9-_R_0_)\"><path d=\"M28.71 17.471c-1.413 1.649-5.1.808-8.236-1.878-3.135-2.687-4.531-6.201-3.118-7.85 1.412-1.649 5.1-.808 8.235 1.878s4.532 6.2 3.119 7.85z\" fill=\"#749BFF\"></path></g><g filter=\"url(#lobe-icons-antigravity-10-_R_0_)\"><path d=\"M18.163 9.077c5.81 3.93 12.502 4.19 14.946.577 2.443-3.612-.287-9.727-6.098-13.658-5.81-3.931-12.502-4.19-14.946-.577-2.443 3.612.287 9.727 6.098 13.658z\" fill=\"#FC413D\"></path></g><g filter=\"url(#lobe-icons-antigravity-11-_R_0_)\"><path d=\"M-.915 2.684c-1.44 3.473-.97 6.967 1.05 7.804 2.02.837 4.824-1.3 6.264-4.772 1.44-3.473.97-6.967-1.05-7.804-2.02-.837-4.824 1.3-6.264 4.772z\" fill=\"#FFEE48\"></path></g></g><defs><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"17.587\" id=\"lobe-icons-antigravity-1-_R_0_\" width=\"19.838\" x=\"-3.288\" y=\"-11.917\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"1.117\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"38.565\" id=\"lobe-icons-antigravity-2-_R_0_\" width=\"38.9\" x=\"4.251\" y=\"-13.493\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"5.4\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"36.517\" id=\"lobe-icons-antigravity-3-_R_0_\" width=\"40.955\" x=\"-21.889\" y=\"-10.592\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.591\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"36.517\" id=\"lobe-icons-antigravity-4-_R_0_\" width=\"40.955\" x=\"-21.889\" y=\"-10.592\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.591\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"36.595\" id=\"lobe-icons-antigravity-5-_R_0_\" width=\"36.632\" x=\"-19.099\" y=\"-10.278\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.591\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"34.087\" id=\"lobe-icons-antigravity-6-_R_0_\" width=\"33.533\" x=\".981\" y=\"8.758\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"4.363\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"35.276\" id=\"lobe-icons-antigravity-7-_R_0_\" width=\"35.978\" x=\"-6.143\" y=\"-21.659\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.954\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"46.523\" id=\"lobe-icons-antigravity-8-_R_0_\" width=\"45.114\" x=\"-11.96\" y=\"-.46\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.531\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"24.054\" id=\"lobe-icons-antigravity-9-_R_0_\" width=\"25.094\" x=\"10.485\" y=\".58\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.159\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"30.007\" id=\"lobe-icons-antigravity-10-_R_0_\" width=\"33.508\" x=\"5.833\" y=\"-12.467\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"2.669\"></feGaussianBlur></filter><filter color-interpolation-filters=\"sRGB\" filterUnits=\"userSpaceOnUse\" height=\"26.151\" id=\"lobe-icons-antigravity-11-_R_0_\" width=\"22.194\" x=\"-8.355\" y=\"-8.876\"><feFlood flood-opacity=\"0\" result=\"BackgroundImageFix\"></feFlood><feBlend in=\"SourceGraphic\" in2=\"BackgroundImageFix\" result=\"shape\"></feBlend><feGaussianBlur result=\"effect1_foregroundBlur_977_115\" stdDeviation=\"3.303\"></feGaussianBlur></filter></defs></svg>","tool-buzz":"<svg xmlns=\"http://www.w3.org/2000/svg\" viewBox=\"0 0 64 48\" aria-hidden=\"true\"> <mask id=\"tool-buzz-cutouts\"> <rect width=\"64\" height=\"48\" fill=\"white\"/> <circle cx=\"25\" cy=\"14\" r=\"4\" fill=\"black\"/> <circle cx=\"39\" cy=\"14\" r=\"4\" fill=\"black\"/> <rect x=\"23\" y=\"24\" width=\"18\" height=\"5\" fill=\"black\"/> <rect x=\"23\" y=\"35\" width=\"18\" height=\"5\" fill=\"black\"/> </mask> <path d=\"M18 9a8 8 0 0 1 8-8h12a8 8 0 0 1 8 8v3h4a12 12 0 1 1 0 24h-4v3a8 8 0 0 1-8 8H26a8 8 0 0 1-8-8v-3h-4a12 12 0 1 1 0-24h4V9Z\" fill=\"currentColor\" mask=\"url(#tool-buzz-cutouts)\"/> </svg>","tool-claude":"<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path clip-rule=\"evenodd\" d=\"M20.998 10.949H24v3.102h-3v3.028h-1.487V20H18v-2.921h-1.487V20H15v-2.921H9V20H7.488v-2.921H6V20H4.487v-2.921H3V14.05H0V10.95h3V5h17.998v5.949zM6 10.949h1.488V8.102H6v2.847zm10.51 0H18V8.102h-1.49v2.847z\" fill=\"#D97757\" fill-rule=\"evenodd\"></path></svg>","tool-codex":"<svg viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M19.503 0H4.496A4.496 4.496 0 000 4.496v15.007A4.496 4.496 0 004.496 24h15.007A4.496 4.496 0 0024 19.503V4.496A4.496 4.496 0 0019.503 0z\" fill=\"#fff\"></path><path d=\"M9.064 3.344a4.578 4.578 0 012.285-.312c1 .115 1.891.54 2.673 1.275.01.01.024.017.037.021a.09.09 0 00.043 0 4.55 4.55 0 013.046.275l.047.022.116.057a4.581 4.581 0 012.188 2.399c.209.51.313 1.041.315 1.595a4.24 4.24 0 01-.134 1.223.123.123 0 00.03.115c.594.607.988 1.33 1.183 2.17.289 1.425-.007 2.71-.887 3.854l-.136.166a4.548 4.548 0 01-2.201 1.388.123.123 0 00-.081.076c-.191.551-.383 1.023-.74 1.494-.9 1.187-2.222 1.846-3.711 1.838-1.187-.006-2.239-.44-3.157-1.302a.107.107 0 00-.105-.024c-.388.125-.78.143-1.204.138a4.441 4.441 0 01-1.945-.466 4.544 4.544 0 01-1.61-1.335c-.152-.202-.303-.392-.414-.617a5.81 5.81 0 01-.37-.961 4.582 4.582 0 01-.014-2.298.124.124 0 00.006-.056.085.085 0 00-.027-.048 4.467 4.467 0 01-1.034-1.651 3.896 3.896 0 01-.251-1.192 5.189 5.189 0 01.141-1.6c.337-1.112.982-1.985 1.933-2.618.212-.141.413-.251.601-.33.215-.089.43-.164.646-.227a.098.098 0 00.065-.066 4.51 4.51 0 01.829-1.615 4.535 4.535 0 011.837-1.388zm3.482 10.565a.637.637 0 000 1.272h3.636a.637.637 0 100-1.272h-3.636zM8.462 9.23a.637.637 0 00-1.106.631l1.272 2.224-1.266 2.136a.636.636 0 101.095.649l1.454-2.455a.636.636 0 00.005-.64L8.462 9.23z\" fill=\"url(#lobe-icons-codex-_R_0_)\"></path><defs><linearGradient gradientUnits=\"userSpaceOnUse\" id=\"lobe-icons-codex-_R_0_\" x1=\"12\" x2=\"12\" y1=\"3\" y2=\"21\"><stop stop-color=\"#B1A7FF\"></stop><stop offset=\".5\" stop-color=\"#7A9DFF\"></stop><stop offset=\"1\" stop-color=\"#3941FF\"></stop></linearGradient></defs></svg>","tool-cursor":"<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path d=\"M22.106 5.68L12.5.135a.998.998 0 00-.998 0L1.893 5.68a.84.84 0 00-.419.726v11.186c0 .3.16.577.42.727l9.607 5.547a.999.999 0 00.998 0l9.608-5.547a.84.84 0 00.42-.727V6.407a.84.84 0 00-.42-.726zm-.603 1.176L12.228 22.92c-.063.108-.228.064-.228-.061V12.34a.59.59 0 00-.295-.51l-9.11-5.26c-.107-.062-.063-.228.062-.228h18.55c.264 0 .428.286.296.514z\"></path></svg>","tool-windsurf":"<svg fill=\"currentColor\" fill-rule=\"evenodd\" viewBox=\"0 0 24 24\" xmlns=\"http://www.w3.org/2000/svg\"><path clip-rule=\"evenodd\" d=\"M23.78 5.004h-.228a2.187 2.187 0 00-2.18 2.196v4.912c0 .98-.804 1.775-1.76 1.775a1.818 1.818 0 01-1.472-.773L13.168 5.95a2.197 2.197 0 00-1.81-.95c-1.134 0-2.154.972-2.154 2.173v4.94c0 .98-.797 1.775-1.76 1.775-.57 0-1.136-.289-1.472-.773L.408 5.098C.282 4.918 0 5.007 0 5.228v4.284c0 .216.066.426.188.604l5.475 7.889c.324.466.8.812 1.351.938 1.377.316 2.645-.754 2.645-2.117V11.89c0-.98.787-1.775 1.76-1.775h.002c.586 0 1.135.288 1.472.773l4.972 7.163a2.15 2.15 0 001.81.95c1.158 0 2.151-.973 2.151-2.173v-4.939c0-.98.787-1.775 1.76-1.775h.194c.122 0 .22-.1.22-.222V5.225a.221.221 0 00-.22-.222z\"></path></svg>"};
const DAY = 86400;
const DEFAULT_ROOTS = ["~/Development", "~/Developer", "~/Projects", "~/projects", "~/Code", "~/code", "~/src", "~/dev", "~/workspace", "~/repos", "~/conductor/repos"];
const AGENT_STATE = "~/Library/Application Support/xyz.block.buzz.desktop/agents/state";
const CODEX_SESSIONS = "~/Library/Application Support/Buzz/codex-home/sessions";
const APPS = [
  { id: "android-studio", name: "Android Studio", match: /^(Android Studio|studio$)/, icon: "app-androidstudio" },
  { id: "vscode", name: "VS Code", match: /^(Visual Studio Code|code)$/, icon: "app-vscode" },
  { id: "vscode-insiders", name: "VS Code Insiders", match: /^Visual Studio Code - Insiders$/, icon: "app-vscode" },
  { id: "cursor", name: "Cursor", match: /^(Cursor|cursor)$/, icon: "app-cursor", mono: true },
  { id: "windsurf", name: "Windsurf", match: /^(Windsurf|windsurf)$/, bundleIds: ["com.exafunction.windsurf"], icon: "tabler-terminal-2", mono: true },
  { id: "antigravity", name: "Antigravity IDE", match: /^Antigravity IDE$/, bundleIds: ["com.google.antigravity-ide"], icon: "tool-antigravity" },
  { id: "xcode", name: "Xcode", match: /^Xcode$/, icon: "app-xcode" },
  { id: "intellij", name: "IntelliJ IDEA", match: /^(IntelliJ IDEA|idea$)/, icon: "app-intellij" },
  { id: "webstorm", name: "WebStorm", match: /^WebStorm/, icon: "tabler-terminal-2", mono: true },
  { id: "pycharm", name: "PyCharm", match: /^PyCharm/, icon: "tabler-terminal-2", mono: true },
  { id: "goland", name: "GoLand", match: /^GoLand/, icon: "tabler-terminal-2", mono: true },
  { id: "zed", name: "Zed", match: /^(Zed|zed)$/, icon: "app-zedindustries", mono: true },
  { id: "sublime", name: "Sublime Text", match: /^(Sublime Text|subl)$/, icon: "tabler-terminal-2", mono: true },
];
const TERMINALS = [
  { id: "terminal", name: "Terminal", match: /^Terminal$/ },
  { id: "iterm", name: "iTerm", match: /^iTerm/ },
  { id: "ghostty", name: "Ghostty", match: /^(Ghostty|ghostty)$/ },
  { id: "warp", name: "Warp", match: /^Warp$/ },
  { id: "wezterm", name: "WezTerm", match: /^(WezTerm|wezterm)$/ },
  { id: "kitty", name: "Kitty", match: /^(kitty|Kitty)$/ },
  { id: "alacritty", name: "Alacritty", match: /^(Alacritty|alacritty)$/ },
];
// External agent tools that can be opened from the Detail pane alongside a Buzz chat.
// Ordered by preference per `id`: folder-capable apps come before focus-only apps.
// `bundleIds` match macOS CFBundleIdentifier reliably even when the .app filename differs (e.g. ChatGPT.app -> com.openai.codex).
const TOOL_APPS = [
  { id: "conductor", name: "Conductor", match: /^Conductor$/, bundleIds: ["com.conductor.app"], mode: "conductor" },
  { id: "claude", name: "Claude Code", match: /^Claude$/, bundleIds: ["com.anthropic.claudefordesktop"], mode: "claude-folder" },
  { id: "codex", name: "Codex", match: /^Codex$/, bundleIds: ["com.openai.codex"], mode: "codex-folder" },
  { id: "cursor", name: "Cursor", match: /^(Cursor|cursor)$/, openPath: true },
  { id: "windsurf", name: "Windsurf", match: /^(Windsurf|windsurf)$/, bundleIds: ["com.exafunction.windsurf"], openPath: true },
  { id: "antigravity", name: "Antigravity IDE", match: /^Antigravity IDE$/, bundleIds: ["com.google.antigravity-ide"], openPath: true },
  { id: "antigravity", name: "Antigravity", match: /^Antigravity$/, bundleIds: ["com.google.antigravity"], openPath: false },
];
// Tools whose icons are read from the user's installed macOS .app bundle rather than bundled.
const RUNTIME_TOOL_ICONS = {
  conductor: ["/Applications/Conductor.app", "~/Applications/Conductor.app"],
};
const HARNESS = { claude: "Claude Code", codex: "Codex", cursor: "Cursor", antigravity: "Antigravity", "claude-acp": "Claude" };

// ---------- pure helpers (also used by the tests) ----------

export function parseScan(text) {
  const repos = new Map();
  const allRepos = new Map();
  const roots = {};
  const mtimes = new Map(), heads = new Map();
  const rows = [];
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "F" && f[1]) roots[f[1]] = f[2] === "1";
    else if (f[0] === "R" || f[0] === "G") {
      const repo = { common: f[1], main: f[2], name: f[2].split("/").pop(), def: f[3] || "", wts: [] };
      allRepos.set(f[1], repo);
      if (f[0] === "R") repos.set(f[1], repo);
    } else if (f[0] === "W") rows.push(f);
    else if (f[0] === "M") {
      const dir = f[2].slice(0, f[2].lastIndexOf("/"));
      if (f[2].endsWith("/HEAD")) heads.set(dir, Number(f[1]) || 0);
      mtimes.set(dir, Math.max(mtimes.get(dir) || 0, Number(f[1]) || 0));
    }
  }
  for (const f of rows) {
    const repo = repos.get(f[1]);
    if (!repo || !f[2]) continue;
    const flags = f[5] || "";
    repo.wts.push({
      path: f[2], name: f[2].split("/").pop(), common: f[1], branch: f[3] || "", sha: f[4] || "",
      locked: flags.includes("locked"), missing: flags.includes("prunable"), mtime: mtimes.get(f[6]) || 0, headAt: heads.get(f[6]) || 0,
    });
  }
  return { repos: [...repos.values()].filter((r) => r.wts.length), allRepos: [...allRepos.values()], roots };
}

export function parseDiscover(text) {
  const byDir = new Map();
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] !== "D" || !f[1]) continue;
    const path = f[1];
    const wts = Number(f[2]) || 0;
    const cur = byDir.get(path) || { path, repos: 0, worktrees: 0 };
    cur.repos += 1;
    cur.worktrees += wts;
    byDir.set(path, cur);
  }
  return [...byDir.values()].sort((a, b) => b.worktrees - a.worktrees || b.repos - a.repos || a.path.localeCompare(b.path));
}

export function parseBranches(text) {
  const out = { def: "", branches: new Map() };
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "D") out.def = f[1] || "";
    else if (f[0] === "B") {
      const track = f[4] || "";
      const ab = (f[5] || "").trim().split(/\s+/);
      const aheadUp = /ahead (\d+)/.exec(track);
      out.branches.set(f[1], {
        commitAt: Number(f[2]) || 0, oid: f[6] || "",
        upstream: f[3] || "",
        gone: track.includes("gone"),
        aheadUpstream: aheadUp ? Number(aheadUp[1]) : 0,
        ahead: ab.length === 2 ? Number(ab[0]) : null,
        behind: ab.length === 2 ? Number(ab[1]) : null,
      });
    }
  }
  return out;
}

export function parsePrs(text) {
  const byBranch = Object.create(null);
  const list = [];
  const checks = {};
  let ok = false;
  for (const chunk of text.split("\n")) {
    if (!chunk.trim()) continue;
    if (chunk.startsWith("K\t")) { const f = chunk.split("\t"); checks[f[1]] = checkState(f[2] || ""); continue; }
    try { const part = JSON.parse(chunk); if (Array.isArray(part)) { ok = true; list.push(...part); } } catch { /* one remote failed */ }
  }
  if (!ok) return null;
  const rank = { OPEN: 2, MERGED: 1, CLOSED: 1 };
  for (const pr of list) {
    const old = byBranch[pr.headRefName];
    if (!old || (rank[pr.state] || 0) > (rank[old.state] || 0) || (pr.state === old.state && pr.number > old.number))
      byBranch[pr.headRefName] = {
        number: pr.number, head: pr.headRefOid || "", state: pr.state, url: pr.url, title: pr.title || "",
        draft: !!pr.isDraft, review: pr.reviewDecision || "", checks: checks[pr.url] || "",
      };
  }
  return byBranch;
}

/** One word for a PR's checks: failing beats running beats passing. */
export function checkState(csv) {
  const results = csv.split(",").filter(Boolean);
  if (!results.length) return "";
  if (results.some((r) => /^(FAILURE|TIMED_OUT|CANCELLED|ACTION_REQUIRED|ERROR|STARTUP_FAILURE)$/.test(r))) return "failing";
  if (results.some((r) => /^(IN_PROGRESS|QUEUED|PENDING|EXPECTED|WAITING|REQUESTED)$/.test(r))) return "running";
  return "passing";
}

/** A short line about an open or finished PR. */
export function prSummary(pr) {
  if (!pr) return "";
  if (pr.state === "MERGED") return "Merged";
  if (pr.state === "CLOSED") return "Closed";
  return [pr.draft ? "Draft" : pr.review === "APPROVED" ? "Approved" : pr.review === "CHANGES_REQUESTED" ? "Changes requested" : "In review",
    pr.checks ? `checks ${pr.checks}` : ""].filter(Boolean).join(" · ");
}

const HEX64 = /^[0-9a-f]{64}$/i;
const threadIdOf = (value) => (typeof value === "string" && HEX64.test(value) ? value.toLowerCase() : undefined);

/** Which chat each agent session belongs to, from Buzz's agent state files. */
export function parseSessions(text) {
  const claude = {};
  const codex = {};
  for (const line of text.split("\n")) {
    const tab = line.indexOf("\t", 2);
    if (!line.startsWith("F\t") || tab < 0) continue;
    const name = decodeURIComponent(line.slice(2, tab));
    let data;
    try { data = JSON.parse(line.slice(tab + 1)); } catch { continue; }
    const parts = name.split(":");
    if (name.startsWith("buzz.claude-code.sessions.v1:")) {
      const agent = parts[1];
      for (const [key, value] of Object.entries(data || {})) {
        const [channel, rawThread] = key.split("/");
        const thread = threadIdOf(rawThread);
        if (value?.id) claude[value.id] = { agent, channel, ...(thread ? { thread } : {}), kind: "claude" };
      }
    } else if (name.startsWith("local.claude-acp/claude-acp/")) {
      const agent = name.split("/").pop();
      for (const [key, value] of Object.entries(data?.conversations || {})) {
        const [channel, rawThread] = key.split("/");
        const thread = threadIdOf(rawThread);
        if (value?.sessionId) claude[value.sessionId] = { agent, channel, ...(thread ? { thread } : {}), kind: "claude-acp" };
      }
    } else if (name.startsWith("buzz.codex.sessions.v")) {
      // buzz.codex.sessions.vN:<https>:<//host>:<owner>:<agent>
      const origin = `${parts[1]}:${parts[2]}`;
      const agent = parts[parts.length - 1];
      for (const [key, value] of Object.entries(data || {})) {
        let parsed;
        try { parsed = JSON.parse(key); } catch { continue; }
        const channel = Array.isArray(parsed) ? parsed[0] : "";
        // Community-wide sessions ("@community") aren't a chat.
        if (!/^[0-9a-f-]{36}$/.test(channel)) continue;
        const thread = threadIdOf(Array.isArray(parsed) ? parsed[1] : undefined);
        if (value?.threadId) codex[value.threadId] = { agent, channel, ...(thread ? { thread } : {}), origin, kind: "codex" };
      }
    }
  }
  return { claude, codex };
}

/** Chats per worktree path, newest first, from the transcript search. */
export function parseLinks(text, sessions) {
  const times = {};
  const hits = [];
  for (const line of text.split("\n")) {
    const f = line.split("\t");
    if (f[0] === "T") times[f[2]] = Number(f[1]) || 0;
    else if (f[0] === "L" && f[1] && f[2]) hits.push(f);
  }
  const byPath = {};
  for (const [, file, path, count, rawThread] of hits) {
    const baseChat = chatOf(file, sessions);
    if (!baseChat) continue;
    const thread = baseChat.thread || threadIdOf(rawThread);
    const chat = thread && !baseChat.thread ? { ...baseChat, thread } : baseChat;
    const at = times[file] || 0;
    const actions = Number(count) || 1;
    const list = (byPath[path] ||= []);
    const same = list.find((c) => c.channel === chat.channel && (c.thread || "") === (chat.thread || "") && c.agent === chat.agent);
    if (same) { same.at = Math.max(same.at, at); same.actions += actions; }
    else list.push({ ...chat, at, actions });
  }
  for (const [path, list] of Object.entries(byPath)) byPath[path] = rankChats(list);
  return byPath;
}

/** Merges parsed transcript links into saved links.
 *  Preserves optimistic `kind: "handoff"` links across full rescans (`incremental = false`)
 *  and upgrades them in place once a real transcript entry arrives for the same chat. */
export function mergeLinks(existing, found, incremental) {
  const merged = {};
  for (const [path, list] of Object.entries(existing || {})) {
    const keep = incremental ? list : list.filter((c) => c.kind === "handoff");
    if (keep.length) merged[path] = keep.map((c) => ({ ...c }));
  }
  for (const [path, chats] of Object.entries(found || {})) {
    const list = merged[path] || [];
    for (const chat of chats) {
      const same = list.find((c) => c.channel === chat.channel && c.agent === chat.agent
        && ((c.thread || "") === (chat.thread || "") || (c.kind === "handoff" && (!chat.thread || !c.thread))));
      if (same) {
        same.at = Math.max(same.at || 0, chat.at || 0);
        same.actions = same.kind === "handoff" ? Math.max(same.actions || 1, chat.actions || 1) : (same.actions || 1) + (chat.actions || 1);
        if (same.kind === "handoff" && chat.kind) same.kind = chat.kind;
        if (!same.thread && chat.thread) same.thread = chat.thread;
        if (!same.origin && chat.origin) same.origin = chat.origin;
      } else {
        list.push({ ...chat });
      }
    }
    merged[path] = rankChats(list);
  }
  return merged;
}

/** Picks the primary chat for a worktree, inheriting a thread ID from another chat in the same channel if the top session is channel-scoped. */
export function primaryChat(chats) {
  const top = chats?.[0];
  if (!top) return null;
  if (top.thread) return top;
  const threaded = chats.find((c) => c.channel === top.channel && c.thread);
  return threaded ? { ...top, thread: threaded.thread } : top;
}

/** Checks if a sidebar worktree chat matches the currently open Buzz target. */
export function sidebarChatMatchesTarget(chat, target) {
  if (!chat || target?.kind !== "conversation" || target.channelId !== chat.channel) return false;
  const openThread = threadIdOf(target.threadRootId || target.messageId);
  return chat.thread ? openThread === chat.thread : !openThread;
}

/** Picks at most one selected worktree path for the sidebar card, preferring the row the user clicked when multiple worktrees share a chat. */
export function selectSidebarPath(items, target, preferredPath = "") {
  const matches = items.filter((item) => sidebarChatMatchesTarget(item.chat, target));
  if (!matches.length) return null;
  if (preferredPath && matches.some((item) => item.path === preferredPath)) return preferredPath;
  return matches[0].path;
}

/** The chats that did the work first; a chat that only touched it once in
 * passing drops out when another chat did most of the work. */
export function rankChats(list) {
  const top = Math.max(...list.map((c) => c.actions));
  return list.filter((c) => c.actions >= Math.max(2, top * 0.1) || c.actions === top)
    .sort((a, b) => b.actions - a.actions || b.at - a.at).slice(0, 8);
}

function chatOf(file, { claude, codex }) {
  const base = file.slice(file.lastIndexOf("/") + 1);
  if (base.endsWith(".jsonl")) {
    const id = base.slice(0, -6);
    if (claude[id]) return claude[id];
    const thread = /([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})\.jsonl$/.exec(base);
    if (thread && codex[thread[1]]) return codex[thread[1]];
    return null;
  }
  const name = decodeURIComponent(base);
  const m = /^([^:]+)\.transcript\.v\d+:([0-9a-f]{64}):([0-9a-f-]{36})(?:\/([0-9a-f]{64}))?(?:\/|$)/.exec(name);
  if (!m) return null;
  const kind = m[1].split("/").pop().replace(/-acp$/, "");
  const thread = threadIdOf(m[4]);
  return { agent: m[2], channel: m[3], ...(thread ? { thread } : {}), kind };
}

// A title describes the work. Paths and Git refs remain exact and searchable.
export function workTitle(wt, pr, nickname) {
  if (nickname) return nickname;
  if (pr?.title && (pr.state === "OPEN" || (pr.head && pr.head === wt.oid))) return pr.title;
  const branch = wt.branch?.replace(/^[^/]+\//, "");
  const raw = branch && !/^\d/.test(branch) ? branch : wt.branch || wt.name;
  const text = raw.replace(/[-_/]+/g, " ").trim().replace(/\bgraphql\b/gi, "GraphQL").replace(/\b(api|ui|ios|ci)\b/gi, word => word.toLowerCase() === "ios" ? "iOS" : word.toUpperCase());
  return text ? text[0].toUpperCase() + text.slice(1) : wt.name;
}

export function matchesSearch(r, query) {
  const text = [r.title, r.wt.name, r.wt.branch, r.wt.path, r.wt.path.replace(/^\/(Users|home)\/[^/]+/, "~"), r.wt.sha, r.repo.main, r.repo.name,
    r.source, r.tool?.id, r.label, r.pr && `#${r.pr.number} ${r.pr.title}`, ...r.chats.flatMap(c => [c.name, "#" + c.name, c.agentInfo?.name])]
    .join(" ").toLowerCase();
  return query.trim().toLowerCase().split(/\s+/).every(word => text.includes(word));
}

// Recent and older partition the inventory. Needs you and Not in Buzz are shortcuts.
export function activityOf(r) {
  const live = r.state === "working" || r.state === "running";
  const needs = r.state === "error" || r.chats.some(c => c.work?.state === "error") || (r.pr?.state === "OPEN" &&
    (r.pr.checks === "failing" || ["APPROVED", "CHANGES_REQUESTED"].includes(r.pr.review)));
  const recent = live || needs || (!r.wt.missing && (!r.merged || r.dirty > 0) && r.last > 0 && !r.stale);
  return { recent, needs, outside: recent && !r.wt.missing && !r.chats.length, older: !recent, priority: live ? 0 : needs ? 1 : 2 };
}

// Give every project a row before showing any project's second branch.
export function previewCounts(groups, capacity, order) {
  const counts = groups.map(() => 1);
  const extra = groups.flatMap((rows, index) => rows.slice(1, 8).map(row => ({ index, row })));
  extra.sort((a, b) => order(a.row, b.row));
  for (const { index } of extra.slice(0, Math.max(0, capacity - groups.length))) counts[index]++;
  return counts;
}

// Eligibility only opens review. The cleanup helper must still verify the files and HEAD twice.
export function derive(wt, facts, now, staleDays) {
  const { status, pr, work } = facts;
  // Index maintenance alone is not work. Keep its timestamp as an extra removal guard.
  const last = Math.max(wt.headAt || 0, wt.commitAt || 0, status?.changedAt || 0, facts.linkedAt || 0);
  const days = last ? Math.floor((now - last) / DAY) : null;
  const dirty = status?.n ?? null;
  const merged = pr?.state === "MERGED" && !!wt.oid && pr.head === wt.oid;
  const unpushed = !wt.branch ? status?.remoteless ?? null : !wt.known ? null
    : !wt.upstream || wt.gone ? (merged ? 0 : wt.ahead) : wt.aheadUpstream;
  const working = work?.state === "working" || work?.state === "waiting";
  const stale = !working && !facts.running && days !== null && days >= staleDays;
  const base = { days, last, dirty, unpushed, pr: pr || null, merged, ready: false, stale };
  const keep = (state, label, reason = label) => ({ ...base, state, label, reason });
  if (wt.missing) return keep("missing", "Folder missing", "Locate the folder before changing its Git record.");
  if (working) return keep("working", "Agent active", "A linked agent is still working.");
  if (facts.running) return keep("running", "In use", "A process is working in this folder.");
  if (work?.state === "error") return keep("error", "Agent error", "Check the linked chat first.");
  if (wt.locked) return keep("locked", "Locked", "Git has locked this worktree.");
  if (dirty === null) return keep("idle", "Status unknown", "Refresh to verify local files.");
  if (dirty > 0) return keep("dirty", `${dirty} local change${dirty === 1 ? "" : "s"}`, "Commit or move local changes first.");
  if (!wt.branch) return keep("detached", "No branch", "Create a branch to keep this commit.");
  if (pr?.state === "OPEN") {
    if (pr.checks === "failing") return keep("attention", "Checks failing", "Resolve the failing checks first.");
    if (pr.review === "CHANGES_REQUESTED") return keep("attention", "Changes requested", "The pull request needs changes.");
    return keep("open", prSummary(pr).split(" · ")[0], `Pull request #${pr.number} is open.`);
  }
  if (unpushed > 0) return keep("idle", `${unpushed} unpushed`, "Local commits need review.");
  if (!wt.oid || unpushed !== 0) return keep("idle", "Sync unknown", "Refresh to verify the branch and commit.");
  if (facts.tool?.id === "conductor") return keep("managed", "In Conductor", "Manage this workspace in Conductor.");
  if (merged || (wt.ahead === 0 && days !== null && days >= 1 && now - (wt.mtime || 0) >= DAY))
    return { ...base, state: "ready", label: merged ? "Merged" : "On default branch", ready: true,
      reason: merged ? `This commit was merged in #${pr.number}.` : "The default branch includes this commit." };
  return keep("idle", base.stale ? "Inactive" : "No changes", "No verified merge yet. Recent work stays here for at least a day.");
}

export function ago(seconds) {
  if (seconds < 60) return "now";
  if (seconds < 3600) return `${Math.round(seconds / 60)}m`;
  if (seconds < DAY) return `${Math.round(seconds / 3600)}h`;
  if (seconds < 60 * DAY) return `${Math.floor(seconds / DAY)}d`;
  return `${Math.floor(seconds / (30 * DAY))}mo`;
}

export function size(kb) {
  if (kb == null) return "";
  if (kb >= 1048576) return `${(kb / 1048576).toFixed(1)} GB`;
  if (kb >= 1024) return `${Math.round(kb / 1024)} MB`;
  return `${kb} KB`;
}

/** Extracts this plugin's update state from Buzz's optional pluginInstaller.updates snapshot. */
export function pluginUpdateState(snapshot, pluginId) {
  if (!snapshot || typeof snapshot !== "object") return { status: "unavailable", available: false, candidate: null, error: "", checkedAt: 0 };
  const candidate = Array.isArray(snapshot.candidates) ? snapshot.candidates.find((c) => c?.id === pluginId) || null : null;
  const error = Array.isArray(snapshot.errors) ? snapshot.errors.find((e) => e?.id === pluginId)?.message || "" : "";
  const status = typeof snapshot.status === "string" ? snapshot.status : "unavailable";
  const checkedAt = typeof snapshot.checkedAt === "number" && snapshot.checkedAt > 0 ? Math.floor(snapshot.checkedAt / 1000) : 0;
  return { status, available: !!candidate, candidate, error, checkedAt };
}

/** Infers a tool from the folder. A linked conversation alone never proves origin. */
export function toolOf(wt, chats) {
  const p = String(wt?.path || "").replace(/\\/g, "/");
  if (/(?:^|\/)(?:conductor\/workspaces|\.conductor)\//.test(p))
    return { id: "conductor", name: "Conductor", icon: "tool-conductor", row: true, ring: true };
  if (/(?:^|\/)\.codex\/worktrees\//.test(p))
    return { id: "codex", name: "Codex", icon: "tool-codex", row: true };
  if (/(?:^|\/)(?:\.claude\/worktrees|claude-worktrees)\//.test(p))
    return { id: "claude", name: "Claude Code", icon: "tool-claude", row: true };
  if (/(?:^|\/)\.cursor\/worktrees\//.test(p))
    return { id: "cursor", name: "Cursor", icon: "tool-cursor", row: true, mono: true };
  if (/(?:^|\/)(?:\.gemini\/antigravity\/worktrees|\.antigravity\/worktrees)\//.test(p))
    return { id: "antigravity", name: "Antigravity", icon: "tool-antigravity", row: true };
  if (/(?:^|\/)\.windsurf\/worktrees\//.test(p))
    return { id: "windsurf", name: "Windsurf", icon: "tool-windsurf", row: true, mono: true };
  if (/(?:^|\/)\.superset\/worktrees\//.test(p))
    return { id: "superset", name: "Superset", icon: "", row: false };
  const primary = primaryChat(chats);
  if (/(?:^|\/)\.buzz\//.test(p)) {
    const harness = primary?.kind ? (HARNESS[primary.kind] || "") : "";
    return { id: "buzz", name: harness ? `Buzz · ${harness}` : "Buzz", icon: "tool-buzz", row: false, mono: true };
  }
  return null;
}

/** Parses helper `app-icon` output (`M\t<mtime>` if cached icon is current, `I\t<mtime>\t<base64>` if extracted). */
export function parseAppIcon(text) {
  for (const line of String(text || "").split("\n")) {
    const f = line.split("\t");
    if (f[0] === "M" && f[1]) return { mtime: Number(f[1]) || 0, unchanged: true };
    if (f[0] === "I" && f[2]) {
      const b64 = f[2].trim();
      if (/^[A-Za-z0-9+/=]+$/.test(b64)) return { mtime: Number(f[1]) || 0, dataUrl: `data:image/png;base64,${b64}` };
    }
  }
  return null;
}

/** Parses helper `conductor-ids` output (`U\t<mtime>` if unchanged, `M\t<mtime>` + `C\t<id>\t<path>` rows if refreshed).
 *  Duplicate paths are dropped so ambiguous matches fall back safely to focusing Conductor. */
export function parseConductorIds(text) {
  let mtime = 0;
  let fresh = false;
  const byPath = {};
  const ambiguous = new Set();
  for (const line of String(text || "").split("\n")) {
    const f = line.split("\t");
    if (f[0] === "U" && f[1]) return { mtime: Number(f[1]) || 0, unchanged: true };
    if (f[0] === "M") { mtime = Number(f[1]) || 0; fresh = true; }
    else if (f[0] === "C" && f[1] && f[2]) {
      const id = f[1].trim();
      const path = f[2].replace(/\/+$/, "");
      if (!path || !/^[A-Za-z0-9._-]+$/.test(id)) continue;
      if (ambiguous.has(path)) continue;
      if (path in byPath && byPath[path] !== id) { delete byPath[path]; ambiguous.add(path); }
      else byPath[path] = id;
    }
  }
  return fresh ? { mtime, unchanged: false, byPath } : null;
}

/** Parses helper `apps` output (`<path>\t<bundleId>` on macOS, `<binary>` on Linux). */
export function parseApps(text) {
  const entries = String(text || "").split("\n").filter(Boolean).map((line) => {
    const [path, bundleId = ""] = line.split("\t");
    return { path, name: path.split("/").pop().replace(/\.app$/, ""), bundleId: bundleId.trim() };
  });
  const findApp = (spec) =>
    (spec.bundleIds?.length ? entries.find((e) => e.bundleId && spec.bundleIds.includes(e.bundleId)) : null)
    || entries.find((e) => spec.match.test(e.name));
  const apps = APPS.map((a) => ({ ...a, app: findApp(a)?.path })).filter((a) => a.app);
  const terminals = TERMINALS.map((t) => ({ ...t, app: findApp(t)?.path })).filter((t) => t.app);
  const toolApps = {};
  for (const t of TOOL_APPS) {
    if (toolApps[t.id]) continue;
    const hit = findApp(t)?.path;
    if (hit) toolApps[t.id] = { ...t, app: hit };
  }
  return { apps, terminals, toolApps };
}

/** Resolves the Detail-pane return action for an external tool worktree.
 *  Uses exact deep-link or folder wording only when the worktree/workspace is targeted;
 *  falls back to honest focus-only or new-session wording otherwise. */
export function toolOpenAction(tool, wt, toolApps, conductorIds) {
  if (!tool || tool.id === "buzz" || !wt?.path || wt.missing) return null;
  const app = toolApps?.[tool.id];
  if (!app?.app) return null;
  if (app.mode === "conductor" || tool.id === "conductor") {
    const id = conductorIds?.[String(wt.path).replace(/\/+$/, "")];
    if (id) {
      return {
        app: app.app,
        appName: app.name,
        label: "Open in Conductor",
        title: "Open this workspace in Conductor",
        args: ["open-app", app.app, `conductor://workspace?id=${encodeURIComponent(id)}`],
      };
    }
    return {
      app: app.app,
      appName: app.name,
      label: "Open Conductor",
      title: "Brings Conductor to the front",
      args: ["open-app", app.app],
    };
  }
  if (app.mode === "claude-folder") {
    return {
      app: app.app,
      appName: app.name,
      label: "New Claude Code session here",
      title: "Start a new Claude Code session in this worktree",
      args: ["open-app", app.app, `claude://code/new?folder=${encodeURIComponent(wt.path)}&source=services`],
    };
  }
  if (app.mode === "codex-folder") {
    return {
      app: app.app,
      appName: app.name,
      label: "Open folder in Codex",
      title: "Open this worktree folder in Codex for new work",
      args: ["open-app", app.app, wt.path],
    };
  }
  if (app.openPath) {
    return {
      app: app.app,
      appName: app.name,
      label: `Open in ${app.name}`,
      title: `Open this worktree in ${app.name}`,
      args: ["open-app", app.app, wt.path],
    };
  }
  return {
    app: app.app,
    appName: app.name,
    label: `Open ${app.name}`,
    title: `Brings ${app.name} to the front`,
    args: ["open-app", app.app],
  };
}

/** True only when Buzz navigation explicitly failed; superseded/cancelled jumps are benign. */
export const isNavFailure = (res) => res?.status === "failed";

const exact = (seconds) => seconds ? new Date(seconds * 1000).toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" }) : "";
const originOf = (relay) => { try { return `https://${new URL(String(relay).replace(/^wss:/, "https:")).host.toLowerCase()}`; } catch { return undefined; } };
const slug = (path) => path.replace(/[/.]/g, "-");

// ---------- plugin ----------

export function apply(ctx) {
  const React = ctx.react;
  const h = React.createElement;
  const { useState, useEffect, useMemo, useSyncExternalStore, useRef } = React;
  const hostUi = ctx.reflect?.get?.("ui");
  const installer = ctx.reflect?.get?.("pluginInstaller");
  const pluginUpdates = installer?.updates;
  const readUpdate = () => pluginUpdateState(pluginUpdates?.getSnapshot?.(), PLUGIN_ID);
  const installSource = () => { try { return installer?.getInstallationSource?.(PLUGIN_ID) || "unavailable"; } catch { return "unavailable"; } };
  const nowSec = () => Math.floor(Date.now() / 1000);

  // ----- saved state (small: a few hundred short entries) -----
  let saved = { names: {}, removed: [], status: {}, size: {}, prs: {}, links: {}, linksAt: 0, lastApp: {}, repoOrder: [], closed: [], settings: {}, appIcons: {} };
  try { saved = { ...saved, ...JSON.parse(localStorage.getItem(STORE_KEY) || "{}") }; } catch { /* first run */ }
  if (!saved.appIcons || typeof saved.appIcons !== "object") saved.appIcons = {};
  const settings = () => ({ roots: DEFAULT_ROOTS, staleDays: 10, view: "auto", sort: "modified", openNew: true, preferredEditor: "auto", preferredTerminal: "auto", ...saved.settings });
  let saveTimer;
  const save = () => {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => { try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch { /* storage full: keep working from memory */ } }, 400);
  };
  const setSetting = (patch) => { saved.settings = { ...saved.settings, ...patch }; save(); emit(); };
  ctx.effect(() => () => clearTimeout(saveTimer));

  // ----- view state (survives navigation between Buzz pages and plugin reloads) -----
  const loadView = () => {
    try {
      const raw = JSON.parse(sessionStorage.getItem(VIEW_KEY) || "{}");
      return {
        filter: typeof raw.filter === "string" ? raw.filter : "all",
        query: typeof raw.query === "string" ? raw.query : "",
        selected: typeof raw.selected === "string" ? raw.selected : null,
        scope: raw.scope === "all" ? "all" : "recent",
        expanded: Array.isArray(raw.expanded) ? raw.expanded.filter((x) => typeof x === "string") : [],
      };
    } catch {
      return { filter: "all", query: "", selected: null, expanded: [] };
    }
  };
  const view = loadView();
  const saveView = () => {
    try { sessionStorage.setItem(VIEW_KEY, JSON.stringify(view)); } catch { /* ignore */ }
  };

  // ----- store: many small updates become at most ten redraws a second -----
  const state = { running: new Set(), phase: "idle", error: "", repos: [], allRepos: [], rootsStatus: {}, apps: null, terminals: null, toolApps: {}, conductorIds: {}, conductorDbMtime: 0, scannedAt: 0, busy: 0, version: 0, sessions: null, toast: null, update: readUpdate(), updating: false, checkingUpdate: false };
  let toastTimer;
  const showToast = (text) => {
    clearTimeout(toastTimer);
    state.toast = { id: Date.now(), text };
    emit();
    toastTimer = setTimeout(() => { state.toast = null; emit(); }, 2600);
  };
  ctx.effect(() => () => clearTimeout(toastTimer));
  const listeners = new Set();
  let notifyTimer;
  const emit = () => {
    state.version++;
    notifyTimer ??= setTimeout(() => { notifyTimer = undefined; for (const l of listeners) l(); }, 100);
  };
  ctx.effect(() => () => clearTimeout(notifyTimer));
  const subscribe = (l) => { listeners.add(l); return () => listeners.delete(l); };
  const relay = () => { try { return ctx.relay?.snapshot?.(); } catch { return undefined; } };

  // ----- processes: one at a time, and only while the page is on screen -----
  let visible = 0;
  let generation = 0;
  let current = null;
  let queue = [];
  const run = async (args, { timeout = 60000, input } = {}) => {
    if (typeof ctx.host.spawn !== "function") throw new Error("Worktrees needs the Buzz desktop app");
    let out = "";
    const guarded = ["check", "remove", "restore", "free", "inspect", "running"].includes(args[0]);
    const proc = await ctx.host.spawn(guarded ? "cleanup" : "wt", { args, onStdout: (d) => { out += d; } });
    current = proc;
    const timer = setTimeout(() => void proc.kill().catch(() => {}), timeout);
    try {
      await proc.end?.(input)?.catch?.(() => {});
      const code = await proc.exited;
      return { code, out };
    } finally {
      clearTimeout(timer);
      if (current === proc) current = null;
    }
  };
  let pumping = false;
  const pump = async () => {
    if (pumping) return;
    pumping = true;
    try {
      while (queue.length && visible > 0) {
        const job = queue.shift();
        if (!job.keep && job.generation !== generation) continue;
        state.busy = queue.length + 1;
        try { await job.run(); } catch { /* one failed job never stops the rest */ }
        emit();
      }
    } finally {
      state.busy = 0;
      pumping = false;
      emit();
    }
  };
  /** `keep` jobs belong to an open panel and survive a rescan. */
  const enqueue = (runJob, { front = false, keep = false } = {}) => {
    const job = { generation, run: runJob, keep };
    if (front) queue.unshift(job); else queue.push(job);
    void pump();
  };

  const allWts = () => state.repos.flatMap((r) => r.wts);
  const signature = (wt) => `${wt.mtime}:${wt.branch || wt.sha}`;

  const queueStatus = (wts, force) => {
    const now = nowSec();
    const need = wts.filter((wt) => {
      if (wt.missing) return false;
      const hit = saved.status[wt.path];
      if (force || !hit || hit.sig !== signature(wt)) return true;
      // Edits to files don't touch git's index, so recent worktrees are rechecked.
      const recent = now - Math.max(wt.mtime, wt.commitAt || 0, hit.changedAt || 0) < 2 * DAY;
      return now - hit.at > (recent ? 150 : DAY);
    }).sort((a, b) => b.mtime - a.mtime);
    for (let i = 0; i < need.length; i += 6) {
      const batch = need.slice(i, i + 6);
      enqueue(async () => {
        const { out } = await run(["status", ...batch.map((w) => (w.branch ? w.path : `d:${w.path}`))], { timeout: 120000 }).catch(() => ({ out: "" }));
        for (const w of batch) delete saved.status[w.path];
        const at = nowSec();
        for (const line of out.split("\n")) {
          const f = line.split("\t");
          if (f[0] !== "S" || f[1] === "") continue;
          const wt = batch.find((w) => w.path === f[4]);
          if (wt) saved.status[wt.path] = { n: Number(f[1]), remoteless: f[2] === "" ? null : Number(f[2]), changedAt: Number(f[3]) || 0, sig: signature(wt), at };
        }
        save();
      });
    }
  };
  const queueSizes = (wts, force = false) => {
    const now = nowSec();
    for (const wt of wts) {
      if (wt.missing) continue;
      const hit = saved.size[wt.path];
      if (!force && hit && now - hit.at < 7 * DAY) continue;
      enqueue(async () => {
        const { out } = await run(["size", wt.path], { timeout: 600000 });
        const kb = Number(out.split("\t")[0]);
        if (Number.isFinite(kb) && kb > 0) { saved.size[wt.path] = { kb, at: nowSec() }; save(); }
      }, { front: force, keep: force });
    }
  };
  const queuePrs = (repos, force = false) => {
    const now = nowSec();
    for (const repo of repos) {
      const hit = saved.prs[repo.common];
      if (!force && hit && now - hit.at < 600) continue;
      enqueue(async () => {
        const { code, out } = await run(["prs", repo.main], { timeout: 60000 });
        const byBranch = code === 0 ? parsePrs(out) : null;
        saved.prs[repo.common] = { at: nowSec(), ok: !!byBranch, byBranch: byBranch || {} };
        save();
      });
    }
  };
  // Chats: which agent conversation worked in which worktree. Transcripts are
  // read in full once; after that only the text added since.
  const queueLinks = (force = false) => {
    const now = nowSec();
    const needsUpgrade = saved.linksVersion !== 4;
    const hasUnlinked = allWts().some((w) => !w.missing && !saved.links[w.path]?.length);
    if (!force && !needsUpgrade && saved.linksAt && now - saved.linksAt < (hasUnlinked ? 30 : 300)) return;
    enqueue(async () => {
      const ses = await run(["sessions", AGENT_STATE], { timeout: 30000 });
      state.sessions = parseSessions(ses.out);
      const paths = allWts().filter((w) => !w.missing).map((w) => w.path);
      const home = /^(\/Users\/[^/]+|\/home\/[^/]+)/.exec(paths[0] || "")?.[1];
      if (!paths.length || !home) return;
      const since = saved.linksAt && !force && !needsUpgrade ? 1 : 0;
      const dirs = [`~/.claude/projects/${slug(`${home}/.buzz`)}`, CODEX_SESSIONS, AGENT_STATE];
      const res = await run(["links", String(since), ...dirs], { timeout: 900000, input: `${paths.join("\n")}\n` });
      if (res.code !== 0 && !res.out) return;
      const found = parseLinks(res.out, state.sessions);
      saved.links = mergeLinks(saved.links, found, !!since);
      saved.linksAt = now;
      saved.linksVersion = 4;
      save();
    });
  };
  // Runtime app icons (e.g. Conductor): extracted from the installed .app only when
  // matching worktrees exist, cached in localStorage, and re-read only if the app updated.
  let appIconsChecked = false;
  const queueAppIcons = (wts, force = false) => {
    if (appIconsChecked && !force) return;
    const needed = Object.entries(RUNTIME_TOOL_ICONS).filter(([id]) =>
      wts.some((wt) => !wt.missing && toolOf(wt, saved.links[wt.path])?.id === id),
    );
    if (!needed.length) return;
    appIconsChecked = true;
    for (const [id, paths] of needed) {
      enqueue(async () => {
        const cached = saved.appIcons?.[id];
        const mtime = cached?.dataUrl && cached?.mtime ? String(cached.mtime) : "0";
        const res = await run(["app-icon", mtime, ...paths], { timeout: 15000 });
        if (res.code !== 0) return;
        const parsed = parseAppIcon(res.out);
        if (!parsed) {
          if (saved.appIcons?.[id]) { delete saved.appIcons[id]; save(); }
          return;
        }
        if (parsed.unchanged) return;
        saved.appIcons = { ...saved.appIcons, [id]: { mtime: parsed.mtime, dataUrl: parsed.dataUrl } };
        save();
      });
    }
  };
  // Ready Conductor workspace IDs for exact `conductor://workspace?id=...` deep links.
  const queueConductorIds = (wts, force = false) => {
    if (!wts.some((wt) => !wt.missing && toolOf(wt, saved.links[wt.path])?.id === "conductor")) return;
    enqueue(async () => {
      const mtime = force ? "0" : String(state.conductorDbMtime || 0);
      const res = await run(["conductor-ids", mtime], { timeout: 15000 });
      if (res.code !== 0) return;
      const parsed = parseConductorIds(res.out);
      if (!parsed) { state.conductorIds = {}; state.conductorDbMtime = 0; return; }
      if (parsed.unchanged) return;
      state.conductorIds = parsed.byPath;
      state.conductorDbMtime = parsed.mtime;
    });
  };

  const BRANCH_FACTS = ["known", "oid", "commitAt", "upstream", "gone", "aheadUpstream", "ahead", "behind"];
  /** `force` reads everything again; a quiet scan refreshes without a loading state. */
  const scan = async ({ force = false, quiet = false } = {}) => {
    // A request during a scan runs once more when it ends, so nothing is missed.
    if (state.scanning) { state.again = { force: force || state.again?.force }; return; }
    state.scanning = true;
    const mine = ++generation;
    queue = queue.filter((job) => job.keep);
    if (!quiet || state.phase !== "ready") { state.phase = "scanning"; state.error = ""; emit(); }
    try {
      const { code, out } = await run(["scan", ...settings().roots]);
      if (mine !== generation) return;
      if (code !== 0) throw new Error("Couldn’t read your repositories");
      const parsed = parseScan(out);
      const repos = parsed.repos;
      // Keep what is already known about each branch, so nothing flickers while it is rechecked.
      const old = new Map(allWts().map((w) => [w.path, w]));
      for (const repo of repos) {
        if (!state.repos.some(r => r.common === repo.common && r.def === repo.def)) continue;
        for (const wt of repo.wts) {
          const before = old.get(wt.path);
          if (before && before.branch === wt.branch) for (const key of BRANCH_FACTS) if (before[key] !== undefined) wt[key] = before[key];
        }
      }
      state.repos = repos;
      state.allRepos = parsed.allRepos;
      state.rootsStatus = parsed.roots;
      state.phase = "ready";
      state.scannedAt = nowSec();
      emit();
      if (!state.apps) {
        enqueue(async () => {
          const res = await run(["apps"]);
          const detected = parseApps(res.out);
          state.apps = detected.apps;
          state.terminals = detected.terminals;
          state.toolApps = detected.toolApps;
        });
      }
      queueAppIcons(allWts(), force);
      queueConductorIds(allWts(), force);
      // One process snapshot per scan, regardless of the number of worktrees.
      if (repos.length) enqueue(async () => {
        const input = allWts().filter(w => !w.missing).map(w => w.path).join("\n") + "\n";
        const res = await run(["running"], { input, timeout: 10000 }).catch(() => null);
        if (mine === generation) state.running = new Set(res?.code === 0 ? res.out.split("\n").filter(Boolean) : []);
      });
      for (const repo of state.repos) {
        enqueue(async () => {
          const names = [...new Set(repo.wts.map((w) => w.branch).filter(Boolean))];
          if (!names.length) return;
          // Buzz allows 256 arguments including the command, repository and default ref.
          const batches = [];
          for (let i = 0; i < names.length; i += 253) {
            const res = await run(["branches", repo.common, repo.def, ...names.slice(i, i + 253)]).catch(() => null);
            if (mine !== generation) return;
            if (res?.code === 0) batches.push(res.out);
          }
          const { def, branches } = parseBranches(batches.join("\n"));
          repo.def = def;
          for (const wt of repo.wts) {
            const b = branches.get(wt.branch);
            if (b) Object.assign(wt, b, { known: true });
            else for (const key of BRANCH_FACTS) delete wt[key];
          }
        });
      }
      enqueue(async () => {
        queueStatus(allWts(), force);
        queueLinks(force);
        queuePrs(state.repos, force);
        queueSizes(allWts());
      });
      const live = new Set(allWts().map((w) => w.path));
      for (const key of ["status", "size", "links"]) for (const p of Object.keys(saved[key])) if (!live.has(p)) delete saved[key][p];
      save();
    } catch (error) {
      if (mine !== generation) return;
      state.phase = "error";
      state.error = String(error?.message || error);
      emit();
    } finally {
      state.scanning = false;
      if (state.again) { const next = state.again; state.again = null; void scan({ ...next, quiet: true }); }
    }
  };
  /** A fresh scan that has finished, for an action that needs its result. */
  const rescan = async () => {
    for (let i = 0; i < 40 && state.scanning; i++) await new Promise((r) => setTimeout(r, 250));
    state.again = null;
    await scan({ quiet: true });
  };

  // Agent activity can change many times a second; redraw at most once a second.
  let activityTimer;
  const activityChanged = () => { activityTimer ??= setTimeout(() => { activityTimer = undefined; emit(); }, 1000); };
  const watchActivity = (only) => {
    const offs = [];
    try {
      const activity = relay()?.session?.agentActivity;
      const channels = new Set(only || Object.values(saved.links).flatMap((list) => list.slice(0, 2).map((c) => c.channel)));
      for (const channel of [...channels].slice(0, 200)) offs.push(activity?.subscribe?.(activityChanged, channel));
    } catch { /* activity is optional */ }
    return () => { clearTimeout(activityTimer); activityTimer = undefined; for (const off of offs) try { off?.(); } catch { /* gone */ } };
  };

  // While the page is on screen: times tick each minute and facts refresh every
  // three. Hidden (another page, or Buzz in the background), nothing runs.
  let ticker;
  let ticks = 0;
  let unwatch = () => {};
  const show = () => {
    if (++visible !== 1) return;
    if (nowSec() - state.scannedAt > 90) void scan({ quiet: true }); else void pump();
    if (state.update.status === "stale") void refreshPluginUpdates(false);
    unwatch = watchActivity();
    ticker = setInterval(() => { if (++ticks % 3 === 0) void scan({ quiet: true }); else emit(); }, 60000);
  };
  const hide = () => {
    if (visible === 0 || --visible !== 0) return;
    clearInterval(ticker);
    unwatch();
  };
  ctx.effect(() => () => { clearInterval(ticker); if (current) void current.kill().catch(() => {}); });

  // ----- plugin updates (native Buzz GitHub updater, optional on older hosts) -----
  let stopUpdateQueue = null;
  let lastUpdateRefresh = 0;
  ctx.effect(() => {
    if (typeof pluginUpdates?.subscribe !== "function") return;
    const sync = () => { state.update = readUpdate(); emit(); };
    sync();
    const off = pluginUpdates.subscribe(sync);
    return () => { off?.(); stopUpdateQueue?.(); stopUpdateQueue = null; };
  });
  const refreshPluginUpdates = async (force = false) => {
    if (typeof pluginUpdates?.refresh !== "function") return state.update;
    const now = nowSec();
    if (!force && (state.update.status !== "stale" || now - lastUpdateRefresh < 900)) return state.update;
    lastUpdateRefresh = now;
    if (force) { state.checkingUpdate = true; emit(); }
    try {
      const snap = await pluginUpdates.refresh();
      state.update = pluginUpdateState(snap, PLUGIN_ID);
      return state.update;
    } catch {
      return state.update;
    } finally {
      if (force) state.checkingUpdate = false;
      emit();
    }
  };
  const applyPluginUpdate = async () => {
    if (typeof pluginUpdates?.queueUpdates !== "function" || state.updating) return;
    let info = readUpdate();
    if (!info.candidate) info = await refreshPluginUpdates(true);
    if (!info.candidate) { showToast("Worktrees is up to date"); return; }
    let q = pluginUpdates.queueUpdates([info.candidate.token]);
    if (!q) {
      info = await refreshPluginUpdates(true);
      if (info.candidate) q = pluginUpdates.queueUpdates([info.candidate.token]);
    }
    if (!q) { showToast("Open Buzz Settings → Plugins to finish updating"); return; }
    state.updating = true;
    emit();
    stopUpdateQueue?.();
    const finish = (snap) => {
      if (!snap || snap.status === "queued" || snap.status === "reviewing") return;
      state.updating = false;
      stopUpdateQueue?.();
      stopUpdateQueue = null;
      const item = snap.items?.find((x) => x.id === PLUGIN_ID);
      if (item?.error) showToast(item.error);
      state.update = readUpdate();
      emit();
    };
    if (typeof pluginUpdates.subscribeQueue === "function") {
      stopUpdateQueue = pluginUpdates.subscribeQueue(q.id, () => finish(pluginUpdates.getQueue?.(q.id)));
      finish(pluginUpdates.getQueue?.(q.id));
    } else {
      state.updating = false;
      emit();
    }
  };

  // ----- agents and chats -----
  let lookups = { at: -1 };
  const fresh = () => {
    if (lookups.at === state.version) return lookups;
    const agents = new Map();
    const names = new Map();
    try {
      const snap = ctx.agents.snapshot();
      for (const a of [...(snap.agents || []), ...(snap.running || [])])
        agents.set(a.pubkey, { name: a.name, picture: a.picture, owner: a.owner, origin: originOf(a.relay) });
    } catch { /* agents load later */ }
    try { for (const c of relay()?.session?.channels?.list?.().channels || []) if (c?.id && c.name) names.set(c.id, (c.channelType === "dm" || c.channelType === "solo" || c.name.startsWith("#") ? "" : "#") + c.name); } catch { /* not connected */ }
    lookups = { at: state.version, agents, names };
    return lookups;
  };
  const agentOf = (pubkey) => fresh().agents.get(pubkey);
  const chatName = (channel) => fresh().names.get(channel) || "";
  const workOf = (chat) => {
    try {
      const local = relay()?.session?.agentActivity?.snapshot?.(chat.channel)?.local || [];
      const mine = local.filter((w) => w.agent === chat.agent).sort((a, b) => b.startedAt - a.startedAt)[0];
      if (!mine) return undefined;
      return { state: mine.state === "working" || mine.state === "waiting" ? "working" : mine.state === "error" ? "error" : "done", at: Math.floor((mine.lastAction?.occurredAt || mine.startedAt) / 1000) };
    } catch { return undefined; }
  };
  const describe = (chat) => {
    const agent = agentOf(chat.agent);
    const harness = HARNESS[chat.kind] || (chat.kind ? chat.kind[0].toUpperCase() + chat.kind.slice(1) : "");
    return { ...chat, agentInfo: agent, name: chatName(chat.channel) || (agent ? `Chat with ${agent.name}` : "Agent chat"), work: workOf(chat), harness };
  };
  const chatTarget = (chat) => {
    const agent = agentOf(chat.agent);
    const snap = relay();
    const viewer = agent?.owner || snap?.viewer;
    const origin = chat.origin || agent?.origin || snap?.origin;
    if (!viewer || !origin || !chat.channel) return null;
    const thread = threadIdOf(chat.thread);
    return {
      version: 1,
      kind: "conversation",
      scope: { viewer, communityOrigin: origin },
      channelId: chat.channel,
      ...(thread ? { messageId: thread, threadRootId: thread } : {}),
    };
  };
  const openChat = async (chat) => {
    const target = chat && chatTarget(chat);
    if (!target) { showToast("Couldn’t open chat"); return; }
    try {
      const res = await ctx.navigation.open(target);
      if (isNavFailure(res)) showToast("Couldn’t open chat");
    } catch {
      showToast("Couldn’t open chat");
    }
  };

  // ----- actions -----
  const runOpen = async (args, label) => {
    try {
      const res = await run(args, { timeout: 15000 });
      if (res.code !== 0) showToast(`Couldn’t open ${label}`);
      return res;
    } catch {
      showToast(`Couldn’t open ${label}`);
      return { code: 1, out: "" };
    }
  };
  const openIn = (app, wt, repo) => {
    saved.lastApp[repo.common] = app.id;
    saved.lastApp["*"] = app.id;
    save();
    emit();
    return runOpen(["open-app", app.app, wt.path], app.name);
  };
  const defaultApp = (repo) => {
    const apps = state.apps || [];
    const pref = settings().preferredEditor;
    if (pref && pref !== "auto") {
      const fixed = apps.find((a) => a.id === pref);
      if (fixed) return fixed;
    }
    return apps.find((a) => a.id === saved.lastApp[repo.common]) || apps.find((a) => a.id === saved.lastApp["*"]) || apps[0];
  };
  const preferredTerminal = () => {
    const terms = state.terminals || [];
    const pref = settings().preferredTerminal;
    if (pref && pref !== "auto") {
      const found = terms.find((t) => t.id === pref);
      if (found) return found;
    }
    return terms.find((t) => t.id === "terminal") || terms[0] || { id: "terminal", name: "Terminal", app: "Terminal" };
  };
  const terminal = (wt) => { const term = preferredTerminal(); return runOpen(["open-app", term.app, wt.path], term.name); };
  const finder = (wt) => runOpen(["reveal", wt.path], "Finder");
  const openUrl = (url) => runOpen(["reveal", url], "link");
  const cleanRoot = (p) => tilde(String(p || "").trim()).replace(/(.+)\/+$/, "$1");
  const effectiveRoots = () => {
    if (Array.isArray(saved.settings.roots)) return saved.settings.roots;
    const keys = Object.keys(state.rootsStatus);
    if (!keys.length) return DEFAULT_ROOTS;
    const existing = DEFAULT_ROOTS.filter((r) => state.rootsStatus[r] === true);
    return existing.length ? existing : DEFAULT_ROOTS.slice(0, 3);
  };
  const pickFolders = async (mode = "multi", prompt = "Choose folder(s) with git repositories") => {
    try {
      const { code, out } = await run(["pick-folder", mode, prompt], { timeout: 300000 });
      if (code !== 0) return [];
      return [...new Set(out.split("\n").map(cleanRoot).filter(Boolean))];
    } catch { return []; }
  };
  const discoverFolders = async () => {
    try {
      const { code, out } = await run(["discover"], { timeout: 60000 });
      if (code !== 0) return [];
      return parseDiscover(out).map((d) => ({ ...d, path: cleanRoot(d.path) }));
    } catch { return []; }
  };
  const addRoots = (paths) => {
    const incoming = paths.map(cleanRoot).filter(Boolean);
    if (!incoming.length) return [];
    const base = effectiveRoots();
    const added = incoming.filter((p) => !base.includes(p));
    if (!added.length) { showToast("Folder already added"); return []; }
    saved.settings = { ...saved.settings, roots: [...base, ...added] };
    save();
    showToast(added.length === 1 ? `Added ${added[0]}` : `Added ${added.length} folders`);
    void scan({ force: true });
    return added;
  };
  const copyText = async (text, label) => {
    try {
      await (ctx.host.writeClipboardText ? ctx.host.writeClipboardText(text) : navigator.clipboard.writeText(text));
      if (label) showToast(`Copied ${label}`);
      return true;
    } catch { showToast("Couldn’t copy to clipboard"); return false; }
  };
  const worktreeArgs = (r) => [r.repo.main, r.wt.path, r.wt.branch, r.wt.oid || r.wt.sha];
  const reviewArgs = (r) => [...worktreeArgs(r), r.wt.missing ? "missing" : !r.ready ? "manual" : r.merged ? r.pr.head : "", r.repo.def || ""];
  const reviewReason = r => r.wt.missing ? "Clear only this Git record. Check for moved folders or disconnected drives first."
    : r.ready ? r.reason : !r.wt.branch ? "Git must find this commit on another branch."
    : "Merge unconfirmed. The branch stays, including any unpushed commits.";
  const errorLine = (out) => out.trim().split("\n").pop() || "Check failed. Refresh and try again.";
  const tilde = (path) => path.replace(/^\/(Users|home)\/[^/]+/, "~");

  // ----- view helpers -----
  const svg = (name) => ({ __html: ICONS[name] || "" });
  const Icon = ({ name, size: px = 16 }) => h("span", { className: "wtp-i", style: { fontSize: px }, "aria-hidden": true, dangerouslySetInnerHTML: svg(name) });
  const AppIcon = ({ app, size: px = 18 }) => h("span", { className: app.mono ? "wtp-i wtp-mono" : "wtp-i", style: { fontSize: px }, "aria-hidden": true, dangerouslySetInnerHTML: svg(app.icon) });
  const IconButton = ({ icon, label, onClick, disabled, children, tone }) =>
    h("button", { type: "button", className: tone ? `wtp-ib wtp-ib-${tone}` : "wtp-ib", "aria-label": label, title: label, disabled, onClick: (e) => { e.stopPropagation(); onClick?.(e); } }, children || h(Icon, { name: icon }));
  const Button = hostUi?.Button || (({ children, onClick, variant, disabled, loading, title }) =>
    h("button", { type: "button", className: `wtp-btn wtp-${variant || "subtle"}`, disabled: disabled || loading, title, onClick }, children));
  const Dialog = hostUi?.Dialog || (({ open, onOpenChange, title, description, children, actions }) =>
    !open ? null : h("div", { className: "wtp-scrim", onClick: () => onOpenChange(false) },
      h("div", { className: "wtp-dialog", role: "dialog", "aria-modal": true, onClick: (e) => e.stopPropagation() },
        h("h2", null, title), description && h("p", { className: "wtp-meta" }, description), children,
        h("div", { className: "wtp-actions" }, actions))));
  const Switch = hostUi?.Switch || (({ checked, onCheckedChange, label }) =>
    h("label", { className: "wtp-line" }, h("input", { type: "checkbox", checked, onChange: (e) => onCheckedChange(e.target.checked) }), label));
  const Input = hostUi?.Input || (({ value, onValueChange, placeholder, "aria-label": aria }) =>
    h("input", { className: "wtp-input", value, placeholder, "aria-label": aria, onChange: (e) => onValueChange(e.target.value) }));
  const Field = hostUi?.Field || (({ label, description, error, children }) =>
    h("label", { className: "wtp-field" }, h("span", null, label), children, (error || description) && h("span", { className: error ? "wtp-note" : "wtp-meta" }, error || description)));
  const Menu = hostUi?.Menu;
  const repoLabel = (repo, repos) => repos.some(o => o !== repo && o.name === repo.name) ? tilde(repo.main) : repo.name;
  const Choice = ({ name, value, options, change }) => hostUi?.Select
    ? h("div", { className: "wtp-choice" }, h("span", { className: "wtp-meta", "aria-hidden": true }, name),
        h(hostUi.Select, { label: name, variant: "compact", value, onValueChange: change,
          options: options.map(([value, label]) => ({ value, label })) }))
    : h("label", { className: "wtp-line" }, name,
        h("select", { value, onChange: e => change(e.target.value) },
          options.map(([key, label]) => h("option", { key, value: key }, label))));
  const Avatar = ({ chat, px = 22 }) => {
    const agent = chat.agentInfo;
    const label = [agent?.name || "Agent", chat.harness].filter(Boolean).join(" · ");
    return h("span", { className: "wtp-av", "data-name": label, "aria-label": label, style: { width: px, height: px } },
      agent?.picture ? h("img", { src: agent.picture, alt: "", loading: "lazy" }) : (agent?.name || "?").slice(0, 1).toUpperCase(),
      chat.work?.state === "working" && h("span", { className: "wtp-av-live" }));
  };
  const PrMark = ({ pr }) => {
    if (!pr) return h("span", { className: "wtp-pr" });
    const merged = pr.state === "MERGED";
    const tone = merged ? "var(--text-categorical-purple)" : pr.state === "CLOSED" || pr.checks === "failing" || pr.review === "CHANGES_REQUESTED" ? "var(--text-danger)" : pr.draft ? "var(--text-metadata)" : "var(--text-success)";
    return h("span", { className: "wtp-pr", style: { color: tone }, title: [`#${pr.number} ${pr.title}`.trim(), prSummary(pr)].filter(Boolean).join(" — ") },
      h(Icon, { name: merged ? "tabler-git-merge" : "tabler-git-pull-request", size: 15 }));
  };
  const ToolMark = ({ tool, decorative = false }) => {
    if (!tool) return null;
    const svgIcon = tool.icon ? ICONS[tool.icon] : "";
    const imgSrc = !svgIcon ? saved.appIcons?.[tool.id]?.dataUrl : "";
    if (!svgIcon && !imgSrc) return null;
    const cls = ["wtp-tool", tool.ring && "wtp-tool-ring"].filter(Boolean).join(" ");
    const props = {
      className: cls,
      role: decorative ? undefined : "img",
      "aria-hidden": decorative ? true : undefined,
      "aria-label": decorative ? undefined : `Folder matches ${tool.name}`,
      title: decorative ? undefined : `Folder matches ${tool.name}`,
    };
    if (svgIcon) return h("span", { ...props, dangerouslySetInnerHTML: { __html: svgIcon } });
    return h("span", props, h("img", { src: imgSrc, alt: "" }));
  };

  const useStore = () => useSyncExternalStore(subscribe, () => state.version);
  /** Every worktree with what is known about it now. `sig` changes only when what a row shows changes. */
  const useRows = () => {
    const version = useStore();
    return useMemo(() => {
      const now = nowSec();
      const stale = settings().staleDays;
      const paths = new Set(allWts().map(w => w.path));
      const parents = new Set();
      for (let path of paths) while (path.lastIndexOf("/") > 0) {
        path = path.slice(0, path.lastIndexOf("/"));
        if (paths.has(path)) parents.add(path);
      }
      const rows = [];
      for (const repo of state.repos) {
        const prs = saved.prs[repo.common];
        const app = defaultApp(repo);
        for (const wt of repo.wts) {
          const chats = (saved.links[wt.path] || []).map(describe);
          const tool = toolOf(wt, chats);
          const work = chats.find(c => c.work?.state === "working")?.work || chats.find(c => c.work?.state === "error")?.work;
          const hit = saved.status[wt.path];
          const linkedAt = Math.max(0, ...chats.map(c => c.at || 0));
          const facts = { status: hit?.sig === signature(wt) ? hit : null, pr: prs?.byBranch?.[wt.branch], work, tool,
            linkedAt, running: state.running.has(wt.path) };
          const row = { wt, repo, chats, tool, app, kb: saved.size[wt.path]?.kb ?? null, ...derive(wt, facts, now, stale) };
          row.quiet = row.ready || (row.stale && !["working", "running", "error", "attention", "open"].includes(row.state) && row.pr?.state !== "OPEN");
          row.linkedTime = linkedAt > 0 && linkedAt === row.last;
          row.when = row.last ? ago(now - row.last) : "";
          row.checking = !wt.missing && row.dirty === null;
          row.title = workTitle(wt, row.pr, saved.names[wt.path]);
          row.source = tool?.name || "Local folder";
          row.ref = wt.branch || `No branch · ${wt.sha.slice(0, 8)}`;
          if (row.ready && parents.has(wt.path)) {
            row.ready = false; row.state = "nested"; row.label = "Nested worktree"; row.reason = "Move the nested worktree first.";
          }
          row.canReview = !!(wt.oid || wt.sha) && !wt.locked && tool?.id !== "conductor" && !parents.has(wt.path)
            && (wt.missing || row.dirty === 0) && !["running", "working", "error"].includes(row.state);
          row.activity = activityOf(row);
          const chat = chats[0];
          const toolIconKey = tool ? (ICONS[tool.icon] ? "svg" : (saved.appIcons?.[tool.id]?.mtime || (saved.appIcons?.[tool.id]?.dataUrl ? "img" : ""))) : "";
          row.sig = [settings().sort, !!state.busy, row.title, row.source, wt.oid, wt.locked, wt.branch, wt.sha, row.state, row.label, row.checking, row.when, row.linkedTime, row.kb, row.pr?.number, row.pr?.state, row.pr?.checks, row.pr?.review,
            tool?.id, tool?.name, toolIconKey, chats.length, chat?.channel, chat?.thread, chat?.agentInfo?.name, chat?.name, chat?.agentInfo?.picture, chat?.work?.state, app?.id].join("|");
          rows.push(row);
        }
      }
      return rows;
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [version]);
  };
  const NATURAL = { modified: "desc", name: "asc", project: "asc", size: "desc" };
  const sorterFor = (sort, dir) => {
    const base = {
      modified: (a, b) => a.last - b.last,
      name: (a, b) => a.title.localeCompare(b.title),
      project: (a, b) => a.repo.name.localeCompare(b.repo.name),
      size: (a, b) => (a.kb ?? -1) - (b.kb ?? -1),
    }[sort] || ((a, b) => a.last - b.last);
    const sign = dir === "asc" ? 1 : -1;
    // Newest first keeps working agents on top.
    if (sort === "modified" && dir !== "asc") return (a, b) => (b.state === "working") - (a.state === "working") || sign * base(a, b);
    return (a, b) => sign * base(a, b) || b.last - a.last;
  };
  const orderRepos = (repos, rows) => {
    const latest = {};
    for (const r of rows) latest[r.repo.common] = Math.max(latest[r.repo.common] || 0, r.last);
    const order = saved.repoOrder || [];
    return [...repos].sort((a, b) => {
      const pinned = saved.pinned || [];
      if (pinned.includes(a.common) !== pinned.includes(b.common)) return pinned.includes(a.common) ? -1 : 1;
      const ia = order.indexOf(a.common), ib = order.indexOf(b.common);
      if (ia !== -1 || ib !== -1) return (ia === -1 ? 1e9 : ia) - (ib === -1 ? 1e9 : ib);
      return (latest[b.common] || 0) - (latest[a.common] || 0);
    });
  };
  const moveRepo = (from, to, repos) => {
    const pinned = saved.pinned || [];
    if (pinned.includes(from) !== pinned.includes(to)) {
      showToast("Pinned projects stay at the top. Unpin to move them freely.");
      return;
    }
    const list = repos.map((r) => r.common);
    const i = list.indexOf(from), j = list.indexOf(to);
    if (i < 0 || j < 0 || i === j) return;
    list.splice(j, 0, list.splice(i, 1)[0]);
    saved.repoOrder = list;
    save();
    emit();
  };
  const bucketOf = (last, now) => {
    if (!last) return "Unknown";
    const start = new Date(now * 1000); start.setHours(0, 0, 0, 0);
    const today = start.getTime() / 1000;
    if (last >= today) return "Today";
    if (last >= today - DAY) return "Yesterday";
    if (last >= today - 6 * DAY) return "This week";
    if (last >= today - 29 * DAY) return "This month";
    return "Older";
  };
  const PREVIEW = 5;

  // ----- page -----
  function Page() {
    const rows = useRows();
    const rootRef = useRef(null);
    // Work only while this page is really on screen.
    useEffect(() => {
      let on = false;
      let seen = false;
      const update = () => {
        const next = seen && document.visibilityState === "visible";
        if (next === on) return;
        on = next;
        if (on) show(); else hide();
      };
      const observer = new IntersectionObserver((entries) => { seen = entries.some((e) => e.isIntersecting); update(); });
      if (rootRef.current) observer.observe(rootRef.current);
      document.addEventListener("visibilitychange", update);
      return () => { observer.disconnect(); document.removeEventListener("visibilitychange", update); if (on) hide(); };
    }, []);
    const s = settings();
    const [filter, setFilterState] = useState(() => view.filter);
    const [query, setQueryState] = useState(() => view.query);
    const [source, setSource] = useState("");
    const [project, setProject] = useState("");
    const [scope, changeScope] = useState(view.scope || "recent");
    const setScope = value => { view.scope = value; saveView(); changeScope(value); };
    const [page, setPage] = useState(0);
    const [listHeight, setListHeight] = useState(36);
    const [selected, setSelectedState] = useState(() => view.selected);
    const [expanded, setExpandedState] = useState(() => new Set(view.expanded));
    const setFilter = (next) => setFilterState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.filter = value; saveView(); return value;
    });
    const setQuery = (next) => setQueryState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.query = value; saveView(); return value;
    });
    const setSelected = (next) => setSelectedState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.selected = value; saveView(); return value;
    });
    const setExpanded = (next) => setExpandedState((old) => {
      const value = typeof next === "function" ? next(old) : next;
      view.expanded = [...value]; saveView(); return value;
    });
    const [dialog, setDialog] = useState(null);
    const [drag, setDrag] = useState(null); // { from, over }
    const [picked, setPicked] = useState(() => new Set());
    const scroll = useRef(0);
    const lastPick = useRef(null);
    const listRef = useRef(null);
    const filterRef = useRef(null);
    const searchInputRef = useRef(null);
    const dragRef = useRef(null);
    const visibleRowsRef = useRef([]);
    // Prevent macOS WKWebView autocorrect from rewriting the search term when clicking away to a worktree.
    useEffect(() => {
      const el = searchInputRef.current;
      if (!el) return;
      const blockAutocorrect = (e) => {
        if (e.inputType === "insertReplacementText") e.preventDefault();
      };
      el.addEventListener("beforeinput", blockAutocorrect);
      return () => el.removeEventListener("beforeinput", blockAutocorrect);
    }, [!!rows.length, !!dialog]);
    const blurSearch = () => {
      const active = document.activeElement;
      if (active && filterRef.current?.contains(active)) active.blur?.();
    };

    const reset = () => { setFilter("all"); setQuery(""); setSource(""); setProject(""); setSelected(null); };
    const filters = [
      ["all", "All states", () => true],
      ["working", "Agent active", r => r.state === "working"],
      ["changes", "Local changes", r => r.dirty > 0],
      ["unpushed", "Unpushed", r => r.unpushed > 0],
      ["prs", "Open PRs", r => r.pr?.state === "OPEN"],
      ["linked", "Linked to Buzz", r => r.chats.length],
      ["detached", "No branch", r => !r.wt.branch],
      ["stale", "Inactive", r => r.stale],
      ["ready", "Cleanup candidates", r => r.ready],
    ];
    const pass = filters.find(([id]) => id === filter)?.[2] || (() => true);
    const narrowed = filter !== "all" || !!query.trim() || !!project || !!source;
    const matches = r => pass(r) && (!project || r.repo.common === project) && (!source || r.source === source)
      && (!query.trim() || matchesSearch(r, query));
    const dir = s.dir || NATURAL[s.sort] || "desc";
    const compact = s.view === "overview" || (s.view === "auto" && (rows.length >= 15 || state.repos.length >= 6));
    const overview = compact || scope === "all";
    const focused = overview && state.repos.find(r => r.common === project);
    const filtered = rows.filter(matches);
    const results = query.trim() || source || filter !== "all";
    const scopes = [["all", "All"], ...(compact ? [["recent", "Recent"], ["needs", "Needs you"], ["outside", "Not in Buzz"], ["older", "Older"]]
      : [["recent", s.view === "flat" ? "One list" : "By repo"]])];
    const inventory = scope === "all" && !focused && !results;
    const board = inventory && !s.listAll;
    const table = overview && !focused && (inventory && !board || !!results);
    const sort = sorterFor(s.sort, dir);
    const defaultOrder = s.sort === "modified" && dir === "desc";
    const shown = overview && scope !== "all" && !results ? filtered.filter(r => r.activity[scope]) : filtered;
    const order = overview && !table && defaultOrder ? (a, b) => a.activity.priority - b.activity.priority || sort(a, b) : sort;
    shown.sort(order);
    const sortBy = id => setSetting({ sort: id, dir: NATURAL[id] });
    const repos = orderRepos(state.repos, rows);
    const closed = new Set(saved.closed || []);
    const [quietOpen, setQuietOpen] = useState(new Set());
    const [collapsedResults, setCollapsedResults] = useState(new Set());
    useEffect(() => {
      setCollapsedResults(new Set()); setPicked(new Set()); lastPick.current = null; setPage(0);
      scroll.current = 0;
      if (listRef.current) listRef.current.scrollTop = 0;
    }, [filter, query, source, project, scope, s.view, s.listAll, s.sort, dir]);
    const now = nowSec();
    const showProject = key => {
      setProject(key); setSelected(null);
      requestAnimationFrame(() => {
        const el = key ? rootRef.current?.querySelector(".wtp-return")
          : listRef.current?.querySelector(`[data-group="${CSS.escape(project)}"] .wtp-project-name`);
        (el || listRef.current)?.focus({ preventScroll: true });
      });
    };
    const pagingRows = !!focused || repos.length === 1;
    // Row and project gap in rem, matching the overview CSS below.
    const rowHeight = 2.25, gap = .875;
    const room = listHeight - 1;
    const headings = focused && scope === "recent" && !results && defaultOrder;
    const limit = pagingRows ? Math.max(5, Math.floor((room - (headings ? 5.4 : 2.75)) / rowHeight))
      : Math.max(10, Math.floor((room + gap) / (rowHeight + gap)));
    let groups, pageCount = 1, currentPage = 0;
    if (table) {
      groups = [{ key: "inventory", rows: shown }];
    } else if (overview) {
      const byRepo = new Map();
      for (const r of shown) {
        if (!byRepo.has(r.repo)) byRepo.set(r.repo, []);
        byRepo.get(r.repo).push(r);
      }
      const items = repos.filter(repo => byRepo.has(repo));
      pageCount = board ? 1 : Math.ceil((pagingRows ? shown.length : items.length) / limit);
      currentPage = Math.max(0, Math.min(page, pageCount - 1));
      const start = currentPage * limit;
      const section = board || pagingRows ? items : items.slice(start, start + limit);
      const capacity = Math.floor((room - (pageCount > 1 ? 3 : 0) - Math.max(0, section.length - 1) * gap) / rowHeight);
      const counts = board || pagingRows ? [] : previewCounts(section.map(repo => byRepo.get(repo)), capacity, order);
      groups = section.map((repo, i) => {
        const all = byRepo.get(repo);
        const fold = board && items.length > 1 && shown.length > 60 && all.length > 12;
        const list = board ? fold && !expanded.has(repo.common) ? all.slice(0, 6) : all
          : pagingRows ? all.slice(start, start + limit) : all.slice(0, counts[i]);
        const chosen = selected && all.find(r => r.wt.path === selected);
        if (chosen && !list.includes(chosen) && !pagingRows) list[list.length - 1] = chosen;
        return { key: repo.common, repo, all, rows: list, fold };
      });
    } else if (s.view !== "flat") {
      groups = repos.map((repo) => {
        const all = shown.filter((r) => r.repo === repo);
        const open = narrowed ? !collapsedResults.has(repo.common) : !closed.has(repo.common);
        const fold = rows.length > 1 && !narrowed && s.sort === "modified" && dir === "desc";
        const quiet = fold ? all.filter(r => r.quiet) : [];
        const active = fold ? all.filter(r => !r.quiet) : all;
        const full = !fold || expanded.has(repo.common);
        const main = full ? active : active.slice(0, PREVIEW);
        const reveal = quietOpen.has(repo.common);
        const extras = quiet.filter(r => reveal || r.wt.path === selected);
        return { key: repo.common, repo, all, open, rows: open ? [...main, ...extras] : [],
          more: open ? active.length - main.length : 0, fewer: open && fold && full && active.length > PREVIEW,
          quiet: open ? quiet.length : 0, reveal,
          kb: all.reduce((sum, r) => sum + (r.kb || 0), 0),
        };
      }).filter((g) => g.all.length);
    } else if (s.sort === "modified" && dir === "desc") {
      const byBucket = new Map();
      for (const r of shown) { const b = bucketOf(r.last, now); if (!byBucket.has(b)) byBucket.set(b, []); byBucket.get(b).push(r); }
      groups = [...byBucket].map(([label, list]) => ({ key: label, label, rows: list, all: list, open: true, more: 0 }));
    } else {
      groups = [{ key: "all", rows: shown, all: shown, open: true, more: 0 }];
    }
    const visibleRows = groups.flatMap((g) => g.rows);
    visibleRowsRef.current = visibleRows;

    const disk = list => {
      const kb = list.filter(r => r.kb != null);
      return kb.length ? size(kb.reduce((sum, r) => sum + r.kb, 0)) + (kb.length < list.length ? "+" : "") : "";
    };
    const detail = selected && (overview ? shown : visibleRows).find(r => r.wt.path === selected);
    // Selection only holds worktrees that still exist.
    const pickedRows = visibleRows.filter((r) => picked.has(r.wt.path));
    const pick = (path, range) => {
      const anchor = lastPick.current;
      setPicked((old) => {
        const next = new Set(old);
        const list = visibleRowsRef.current;
        const from = range && anchor ? list.findIndex((r) => r.wt.path === anchor) : -1;
        const to = list.findIndex((r) => r.wt.path === path);
        if (from >= 0 && to >= 0) {
          const on = !old.has(path) || old.has(anchor);
          for (const r of list.slice(Math.min(from, to), Math.max(from, to) + 1)) if (on) next.add(r.wt.path); else next.delete(r.wt.path);
        } else if (next.has(path)) next.delete(path); else next.add(path);
        return next;
      });
      lastPick.current = path;
    };
    const [copiedPaths, setCopiedPaths] = useState(false);
    const copyPaths = async () => { if (await copyText(pickedRows.map((r) => r.wt.path).join("\n"))) { setCopiedPaths(true); setTimeout(() => setCopiedPaths(false), 1500); } };
    const toggleGroup = (common) => {
      const next = new Set(narrowed ? collapsedResults : saved.closed || []);
      if (next.has(common)) next.delete(common); else next.add(common);
      if (narrowed) return setCollapsedResults(next);
      saved.closed = [...next]; save(); emit();
    };

    const onKey = (e) => {
      if (dialog || e.metaKey || e.ctrlKey || !rootRef.current?.contains(e.target)) return;
      if (e.target.closest("input, textarea, select, [role=dialog], [role=menu], [role=listbox]")) { if (e.key === "Escape") e.target.blur?.(); return; }
      const i = visibleRows.findIndex((r) => r.wt.path === selected);
      const selectRow = (r) => { if (!r) return; setSelected(r.wt.path); listRef.current?.querySelector(`[data-path="${CSS.escape(r.wt.path)}"]`)?.scrollIntoView({ block: "nearest" }); };
      if (e.key === "ArrowDown" || e.key === "j") { e.preventDefault(); selectRow(visibleRows[Math.min(visibleRows.length - 1, i + 1)]); }
      else if (e.key === "ArrowUp" || e.key === "k") { e.preventDefault(); selectRow(visibleRows[Math.max(0, i - 1)]); }
      else if (e.key === "Escape") { if (pickedRows.length) setPicked(new Set()); else if (detail) closeDetail(); else if (focused) showProject(""); }
      else if (e.key === "x" && detail) { e.preventDefault(); pick(selected, e.shiftKey); }
      else if (e.key === "/") { e.preventDefault(); searchInputRef.current?.focus(); }
      else if (e.key === "?") { e.preventDefault(); setDialog((d) => (d === "shortcuts" ? null : "shortcuts")); }
      else if (e.key === "n") { e.preventDefault(); setDialog("new"); }
      else if (!detail || detail.wt.missing) return;
      else if (e.key === "o") { if (detail.app) void openIn(detail.app, detail.wt, detail.repo); }
      else if (e.key === "c") { const chat = primaryChat(detail.chats); if (chat) openChat(chat); else setDialog({ handoff: detail }); }
      else if (e.key === "f") void finder(detail.wt);
      else if (e.key === "t") void terminal(detail.wt);
      else if (e.key === "Backspace" || e.key === "Delete") { e.preventDefault(); setDialog({ remove: pickedRows.length ? pickedRows : [detail] }); }
    };

    // Drag a repo heading to reorder. Pointer events, because they work in every webview.
    const groupPointer = (repo) => ({
      onPointerDown: (e) => { if (e.button === 0) dragRef.current = { from: repo.common, x: e.clientX, y: e.clientY, moved: false }; },
      onPointerMove: (e) => {
        const d = dragRef.current;
        if (!d) return;
        if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 6) return;
        if (!d.moved) { d.moved = true; e.currentTarget.setPointerCapture?.(e.pointerId); }
        const target = document.elementFromPoint(e.clientX, e.clientY)?.closest?.("[data-repo],[data-group]");
        const over = target?.dataset.repo || target?.dataset.group;
        setDrag((old) => (old?.from === d.from && old?.over === over ? old : { from: d.from, over }));
      },
      onPointerUp: () => {
        const d = dragRef.current;
        dragRef.current = null;
        if (!d?.moved) return;
        if (drag?.over) moveRepo(d.from, drag.over, repos);
        setDrag(null);
        d.swallow = true;
        dragRef.current = d;
        setTimeout(() => { if (dragRef.current === d) dragRef.current = null; }, 0);
      },
      onPointerCancel: () => { dragRef.current = null; setDrag(null); },
    });

    const row = (r, flat) => h(Row, { key: r.wt.path, r, sig: r.sig, flat, compact: overview, table, board, selected: r.wt.path === selected,
      picked: picked.has(r.wt.path), onPick: pick, onSelect: setSelected, onRemove: (item) => setDialog({ remove: [item] }), onHandoff: (item) => setDialog({ handoff: item }) });
    const returnTo = useRef(null);
    const closeDetail = () => {
      returnTo.current = listRef.current?.querySelector(`[data-path="${CSS.escape(selected)}"] .wtp-name`);
      setSelected(null);
    };
    useEffect(() => {
      if (selected === null && returnTo.current) {
        returnTo.current.focus({ preventScroll: true });
        returnTo.current = null;
      }
    }, [selected]);
    const sortOptions = [["modified", "Last activity"], ["name", "Name"], ["project", "Project"], ["size", "Disk size"]];
    const applied = [!overview && project && repos.find(r => r.common === project)?.name, source, filter !== "all" && filters.find(([id]) => id === filter)?.[1]].filter(Boolean);
    const review = dialog === "cleanup" || dialog?.remove;
    useEffect(() => {
      if (!review && listRef.current) {
        listRef.current.scrollTop = scroll.current;
        if (document.activeElement === document.body) listRef.current.focus({ preventScroll: true });
      }
    }, [!!review]);
    // Time tabs never silently narrow the cleanup review. Explicit search and filters do.
    const targets = dialog?.remove || (overview ? filtered : shown);
    React.useLayoutEffect(() => {
      const list = listRef.current;
      if (!overview || !list) return;
      const measure = () => {
        const rem = parseFloat(getComputedStyle(document.documentElement).fontSize);
        if (list.clientHeight) setListHeight(list.clientHeight / rem);
      };
      measure();
      const observer = new ResizeObserver(measure);
      observer.observe(list);
      return () => observer.disconnect();
    }, [overview, !!review]);
    const actions = [
      { label: "Refresh worktrees", disabled: state.phase === "scanning", onSelect: () => { void scan({ force: true }); void refreshPluginUpdates(false); } },
      { label: "Folders & settings", onSelect: () => setDialog("settings") },
      { label: "Keyboard shortcuts", onSelect: () => setDialog("shortcuts") },
    ];
    const sectionFor = r => r.activity.priority < 2 ? "Working now or needs you"
      : r.days === 0 ? "Last 24 hours" : r.days < 7 ? "Last 7 days" : "Earlier";
    const pinned = saved.pinned || [];
    const kept = pinned.includes(project);
    const pin = () => { saved.pinned = kept ? pinned.filter(key => key !== project) : [...pinned, project]; save(); emit(); };
    const header = h("header", { className: "wtp-top" },
      focused && h("button", { type: "button", className: "wtp-link wtp-return", onClick: () => showProject("") }, "← All projects"),
      h("h1", { title: focused ? focused.main : undefined }, focused ? repoLabel(focused, repos) : "Worktrees"),
      focused && h("button", { type: "button", className: "wtp-link wtp-keep", "aria-pressed": kept, onClick: pin }, h(Icon, { name: "tabler-pin", size: 15 }), kept ? "Kept at top" : "Keep at top"),
      state.busy > 0 && h("span", { className: "wtp-spin", role: "status", "aria-label": "Checking worktrees" }),
      state.update?.available && h(Button, { size: "sm", variant: "subtle", loading: state.updating, onClick: () => void applyPluginUpdate() }, "Update"),
      h("span", { className: "wtp-grow" }),
      rows.length > 0 && h("div", { className: "wtp-search", ref: filterRef },
          h(Icon, { name: "tabler-search", size: 15 }),
          h("input", {
            ref: searchInputRef,
            type: "text",
            role: "searchbox",
            name: "worktrees-filter",
            className: "wtp-search-input",
            value: query,
            placeholder: focused ? "Search this project" : "Search worktrees",
            "aria-label": "Filter worktrees",
            autoComplete: "off",
            autoCorrect: "off",
            autoCapitalize: "off",
            spellCheck: false,
            "data-1p-ignore": "true",
            "data-lpignore": "true",
            "data-form-type": "other",
            onChange: (e) => { setSelected(null); setQuery(e.target.value); },
          }),
          query
            ? h(React.Fragment, null,
                h("button", {
                  type: "button",
                  className: "wtp-search-clear",
                  "aria-label": "Clear search",
                  title: "Clear search",
                  onMouseDown: (e) => e.preventDefault(),
                  onClick: () => { setSelected(null); setQuery(""); searchInputRef.current?.focus(); },
                }, h(Icon, { name: "tabler-x", size: 13 })))
            : h("kbd", { className: "wtp-search-key", "aria-hidden": true }, "/")),
      rows.length > 0 && h(IconButton, { icon: "tabler-filter", label: applied.length ? `Filters (${applied.length})` : "Filters and sorting", onClick: () => setDialog("filters") }),
      (rows.length > 0 || saved.removed.length > 0) && h(Button, { variant: "subtle", onClick: () => setDialog("cleanup") }, "Clean up"),
      rows.length > 0 && h(Button, { variant: "prominent", onClick: () => setDialog("new"), title: "New worktree (n)", "aria-label": "New worktree" }, h("span", null, "New", h("span", { className: "wtp-long" }, " worktree"))),
      Menu ? h(Menu, { "aria-label": "Worktree options", align: "end", items: actions })
        : h("details", null, h("summary", null, "More"), actions.map(a => h(Button, { key: a.label, disabled: a.disabled, onClick: a.onSelect }, a.label))));
    return h("div", { className: "wtp", ref: rootRef, onKeyDown: onKey },
      h("style", null, STYLE),
      review ? h(Cleanup, { rows, targets, scoped: narrowed && !dialog?.remove, direct: !!dialog?.remove,
        onClose: r => {
          if (r) {
            if (!matches(r)) reset();
            if (overview) { setProject(r.repo.common); setScope(r.activity.recent ? "recent" : "older"); }
            if (narrowed) setCollapsedResults(new Set());
            saved.closed = saved.closed.filter(key => key !== r.repo.common);
            setExpanded(old => new Set(old).add(r.repo.common));
            setSelected(r.wt.path);
          }
          setPicked(new Set()); setDialog(null);
        } })
        : h(React.Fragment, null, header,
      dialog === "filters" && h(Dialog, {
        open: true, title: "Filters and sorting", description: "Last scan " + exact(state.scannedAt),
        onOpenChange: open => { if (!open) setDialog(null); },
        actions: [h(Button, { key: "reset", variant: "subtle", disabled: !narrowed, onClick: reset }, "Clear all"),
          h(Button, { key: "done", variant: "prominent", onClick: () => setDialog(null) }, `Show ${shown.length}`)],
      }, h("div", { className: "wtp-options" },
            h(Choice, { name: "Repository", value: project, change: setProject,
              options: [["", "All repos"], ...repos.map(repo => [repo.common, repoLabel(repo, repos)])] }),
            h(Choice, { name: "Tool", value: source, change: setSource,
              options: [["", "All tools"], ...Array.from(new Set(rows.map(r => r.source))).sort().map(t => [t, t])] }),
            h(Choice, { name: "Status", value: filter, change: setFilter, options: filters.map(([id, name, test]) => [id, `${name} (${rows.filter(test).length})`]) }),
            h(Choice, { name: "Layout", options: [["auto", "Automatic"], ["overview", "Overview"], ["repo", "By repo"], ["flat", "One list"]], value: s.view, change: value => { setScope("recent"); setSetting({ view: value }); } }),
            h(Choice, { name: "Sort by", value: s.sort, change: sortBy, options: sortOptions }),
            h(Choice, { name: "Order", value: dir, options: [["asc", "Ascending"], ["desc", "Descending"]], change: dir => setSetting({ dir }) }))),
      rows.length > 0 && h("div", { className: "wtp-views" },
        results ? h(React.Fragment, null, h("span", { role: "status" }, `${shown.length} result${shown.length === 1 ? "" : "s"} across all dates`),
            applied.length > 0 && h("button", { className: "wtp-applied", "aria-label": "Clear filters", onClick: () => { setFilter("all"); setSource(""); if (!overview) setProject(""); } },
              applied.join(" · "), h(Icon, { name: "tabler-x", size: 14 })))
          : h("div", { role: "group", "aria-label": "Activity" }, scopes.map(([id, label]) =>
            h("button", { key: id, type: "button", "aria-pressed": scope === id, title: compact && id === "recent" ? `Last ${s.staleDays} days and ongoing work` : undefined,
              onClick: () => { if (scope !== id) { setScope(id); setSelected(null); } } },
              label, (id === "all" || compact) && h("span", { className: id === "all" ? "wtp-total" : "" }, id === "all" ? filtered.length : filtered.filter(r => r.activity[id]).length)))),
        h("span", { className: "wtp-grow" }),
        inventory && h("div", { className: "wtp-modes" },
          h("span", { title: "Total measured disk usage" }, disk(shown)),
          h("div", { role: "group", "aria-label": "All worktrees layout", className: "wtp-seg" },
            [["By project", "tabler-layout-columns"], ["One list", "tabler-list"]].map(([label, icon], i) =>
              h("button", { key: label, type: "button", title: label, "aria-label": label, "aria-pressed": i ? table : board,
                onClick: () => setSetting({ listAll: !!i }) }, h(Icon, { name: icon, size: 16 }))))),
        !results && compact && scope === "recent" && h("span", { className: "wtp-scope-note" }, `Last ${s.staleDays} days + ongoing`)),
      h("div", { className: "wtp-body", onMouseDown: blurSearch },
        h("div", { className: ["wtp-list", pickedRows.length && "wtp-picking", overview && "wtp-overview", table && "wtp-table"].filter(Boolean).join(" "), ref: listRef, onScroll: e => { scroll.current = e.currentTarget.scrollTop; }, role: "region", "aria-label": "Worktrees", tabIndex: -1 },
          state.phase === "error" ? h("div", { className: "wtp-empty", role: "alert" }, h("p", null, state.error), h(Button, { size: "sm", variant: "subtle", onClick: () => void scan({ force: true }) }, "Try again"))
            : state.phase !== "ready" && !rows.length ? h("p", { className: "wtp-empty" }, "Looking for worktrees…")
            : !rows.length ? h(EmptyOnboarding, { allRepos: state.allRepos, onNew: () => setDialog("new"), onSettings: () => setDialog("settings") })
            : overview && !shown.length && !results ? h("div", { className: "wtp-empty", role: "status" },
                h("p", null, {recent: "No recent work here. Older worktrees are still available.", older: "No older or finished worktrees.", outside: "No recent worktrees without a linked chat.", needs: "No reviews, failing checks or agent errors to address."}[scope]),
                h(Button, { size: "sm", variant: "subtle", onClick: () => setScope(scope === "recent" ? "older" : "recent") }, scope === "recent" ? "See older worktrees" : "Back to recent"))
            : !shown.length ? h("div", { className: "wtp-empty" }, h("p", null, "No worktrees match these filters."), h(Button, { size: "sm", variant: "subtle", onClick: () => { reset(); setScope("all"); } }, "Show all worktrees"))
            : h("div", { className: board ? "wtp-inventory" : undefined },
              table && h("div", { className: "wtp-columns" }, [["name", "Name"], ["project", "Project"], ["size", "Size"], ["modified", "Activity"]].map(([id, label]) =>
                h("button", { type: "button", key: id, className: "wtp-sort-" + id,
                  title: s.sort === id ? `Sorted ${dir === "asc" ? "ascending" : "descending"}` : "Sort by " + label,
                  onClick: () => s.sort === id ? setSetting({ dir: dir === "asc" ? "desc" : "asc" }) : sortBy(id) },
                  label, s.sort === id && h(Icon, { name: dir === "asc" ? "tabler-chevron-up" : "tabler-chevron-down", size: 13 })))),
              groups.map((g) => {
              if (!g.repo) return h("section", { key: g.key }, g.label && h("div", { className: "wtp-bucket" }, g.label, h("span", null, g.rows.length)), g.rows.map((r) => row(r, true)));
              const { repo } = g;
              if (overview) return h("section", { key: g.key, className: focused ? "wtp-project" : board ? "wtp-tile" : "wtp-lane", "data-group": repo.common, "data-drop": drag?.over === repo.common || undefined, "data-large": board && g.rows.length > 15 || undefined },
                !focused && h("button", { type: "button", className: "wtp-project-name", title: tilde(repo.main) + " · Drag or use Alt + ↑ / ↓ to reorder",
                  ...groupPointer(repo), onKeyDown: e => {
                    if (!e.altKey || !["ArrowUp", "ArrowDown"].includes(e.key)) return;
                    e.preventDefault(); e.stopPropagation();
                    const to = groups[groups.indexOf(g) + (e.key === "ArrowUp" ? -1 : 1)];
                    if (to) moveRepo(repo.common, to.repo.common, repos);
                  },
                  "aria-label": `Open ${repoLabel(repo, repos)}, ${g.all.length} worktree${g.all.length === 1 ? "" : "s"}`,
                  onClick: () => { if (!dragRef.current?.swallow) showProject(repo.common); } },
                  h("b", null, repoLabel(repo, repos)),
                  (board || g.all.length > g.rows.length) && h("span", null, g.all.length),
                  (pinned.includes(repo.common) || !board) && h(Icon, { name: pinned.includes(repo.common) ? "tabler-pin" : "tabler-chevron-right", size: 14 }),
                  board && h("span", { className: "wtp-disk" }, disk(g.all))),
                h("div", { className: "wtp-tasks" }, g.rows.map((r, i) => {
                  if (!headings) return row(r, false);
                  const heading = sectionFor(r);
                  return h(React.Fragment, { key: r.wt.path },
                    (!i || heading !== sectionFor(g.rows[i - 1])) && h("h3", null, heading), row(r, false));
                })), g.fold && h("button", { type: "button", className: "wtp-more", "aria-expanded": expanded.has(g.key),
                  onClick: () => setExpanded(old => { const next = new Set(old); if (next.has(g.key)) next.delete(g.key); else next.add(g.key); return next; }) },
                  expanded.has(g.key) ? "Show fewer" : `Show ${g.all.length - g.rows.length} more`));
              const i = repos.indexOf(repo);
              return h("section", { key: g.key, "data-repo": repo.common, className: drag && drag.over === repo.common && drag.from !== repo.common ? "wtp-drop" : drag?.from === repo.common ? "wtp-dragging" : "" },
                h("div", { className: "wtp-group", title: `${tilde(repo.main)} — drag to reorder`, ...groupPointer(repo) },
                  h("button", { type: "button", className: "wtp-group-toggle", "aria-expanded": g.open,
                    onClick: () => { if (dragRef.current?.swallow) return; toggleGroup(repo.common); },
                    onKeyDown: (e) => {
                      if (!e.altKey) return;
                      if (e.key === "ArrowUp" && i > 0) { e.preventDefault(); e.stopPropagation(); moveRepo(repo.common, repos[i - 1].common, repos); }
                      if (e.key === "ArrowDown" && i < repos.length - 1) { e.preventDefault(); e.stopPropagation(); moveRepo(repo.common, repos[i + 1].common, repos); }
                    } },
                    h("span", { className: "wtp-root" }), repoLabel(repo, repos), !g.open && ` (${g.all.length})`),
                  h("span", { className: "wtp-grow" }),
                  s.sort === "size" && g.kb > 0 && h("span", { className: "wtp-meta" }, size(g.kb))),
                g.rows.map((r) => row(r, false)),
                g.more > 0 && h("button", { type: "button", className: "wtp-more", onClick: () => setExpanded((old) => new Set(old).add(repo.common)) }, `Show ${g.more} more`),
                g.fewer && h("button", { type: "button", className: "wtp-more", onClick: () => setExpanded((old) => { const next = new Set(old); next.delete(repo.common); return next; }) }, "Show fewer"),
                g.quiet > 0 && h("button", { type: "button", className: "wtp-more", "aria-expanded": g.reveal,
                  onClick: () => {
                    if (g.reveal && detail?.repo === repo && detail.quiet) setSelected(null);
                    setQuietOpen(old => { const next = new Set(old); if (g.reveal) next.delete(g.key); else next.add(g.key); return next; });
                  } }, h(Icon, { name: g.reveal ? "tabler-chevron-down" : "tabler-chevron-right", size: 14 }),
                  g.reveal ? "Hide finished and quiet" : `${g.quiet} finished or quiet`));
            })),
          pageCount > 1 && h("nav", { className: "wtp-pager", "aria-label": "Worktree pages" },
            [-1, 0, 1].map(step => step ? h(Button, { key: step, variant: "ghost", size: "sm",
              disabled: currentPage + step < 0 || currentPage + step >= pageCount,
              "aria-label": step < 0 ? "Previous page" : "Next page", onClick: () => {
                setPage(currentPage + step); setSelected(null); setPicked(new Set()); listRef.current.scrollTop = 0;
              } }, step < 0 ? "← Previous" : "Next →")
              : h("span", { key: "count", role: "status" }, `${currentPage + 1} of ${pageCount}`))),
          pickedRows.length > 0 && h("div", { className: "wtp-selbar", role: "toolbar", "aria-label": "Selected worktrees" },
            h("span", null, `${pickedRows.length} selected`),
            h("span", { className: "wtp-grow" }),
            h("button", { type: "button", className: "wtp-selbtn", onClick: copyPaths }, copiedPaths ? "Copied" : "Copy paths"),
            h("button", { type: "button", className: "wtp-selbtn", onClick: () => setDialog({ remove: pickedRows }) }, "Review cleanup"),
            h(IconButton, { icon: "tabler-x", label: "Clear selection (Esc)", onClick: () => setPicked(new Set()) }))),
        detail && h(Detail, { key: detail.wt.path, r: detail, onClose: closeDetail, onRemove: () => setDialog({ remove: [detail] }), onHandoff: () => setDialog({ handoff: detail }) })),
      ),
      dialog === "settings" && h(Settings, { onClose: () => setDialog(null) }),
      dialog === "shortcuts" && h(Shortcuts, { onClose: () => setDialog(null) }),
      dialog === "new" && h(NewWorktree, { repos: state.allRepos.length ? state.allRepos : repos,
        preferred: detail?.repo || repos.find(r => r.common === project), onClose: () => setDialog(null),
        onCreated: wt => {
          reset();
          if (overview) setScope("all");
          saved.closed = saved.closed.filter(key => key !== wt.common);
          setExpanded(old => new Set(old).add(wt.common));
          setSelected(wt.path);
          showToast(`Created ${wt.name}`);
        } }),
      dialog?.handoff && h(HandoffDialog, { r: dialog.handoff, onClose: () => setDialog(null) }),
      state.toast && h("div", { key: state.toast.id, className: "wtp-toast", role: "status", "aria-live": "polite" }, state.toast.text));
  }

  function EmptyOnboarding({ allRepos, onNew, onSettings }) {
    const [picking, setPicking] = useState(false);
    const [scanning, setScanning] = useState(false);
    const [found, setFound] = useState(null);
    const [addedSet, setAddedSet] = useState(() => new Set());
    const choose = async () => {
      setPicking(true);
      try {
        const picked = await pickFolders("multi", "Choose folder(s) with git repositories");
        if (picked.length) addRoots(picked);
      } finally { setPicking(false); }
    };
    const autoDetect = async () => {
      setScanning(true);
      try {
        const list = await discoverFolders();
        const existing = new Set(effectiveRoots());
        setFound(list.filter((d) => !existing.has(d.path)).slice(0, 8));
      } finally { setScanning(false); }
    };
    const addOne = (path) => {
      addRoots([path]);
      setAddedSet((old) => new Set(old).add(path));
    };
    const hasRepos = allRepos.length > 0;
    return h("div", { className: "wtp-onboard" },
      h("div", { className: "wtp-onboard-icon" }, h(Icon, { name: hasRepos ? "tabler-git-branch" : "tabler-folder", size: 22 })),
      h("h2", null, hasRepos ? "Ready for your first worktree" : "Choose where your repositories live"),
      h("p", { className: "wtp-meta" }, hasRepos
        ? `Found ${allRepos.length} git ${allRepos.length === 1 ? "repository" : "repositories"} in your folders. Worktrees let you check out multiple branches side by side — no stashing, no switching.`
        : "Pick any folder with git repositories or worktrees, or scan your home folder automatically. Folder scanning runs locally on your device."),
      h("div", { className: "wtp-inline", style: { marginTop: 14, flexWrap: "wrap", justifyContent: "center" } },
        hasRepos
          ? [
              h(Button, { key: "new", size: "sm", variant: "prominent", onClick: onNew }, "Create your first worktree"),
              h(Button, { key: "add", size: "sm", variant: "subtle", loading: picking, onClick: choose }, "Choose folder…"),
              h(Button, { key: "set", size: "sm", variant: "subtle", onClick: onSettings }, "Manage folders"),
            ]
          : [
              h(Button, { key: "pick", size: "sm", variant: "prominent", loading: picking, onClick: choose }, "Choose folder…"),
              h(Button, { key: "auto", size: "sm", variant: "subtle", loading: scanning, onClick: autoDetect }, scanning ? "Scanning…" : "Auto-detect folders"),
              h(Button, { key: "set", size: "sm", variant: "subtle", onClick: onSettings }, "Settings"),
            ]),
      found && h("div", { className: "wtp-discover", style: { marginTop: 18, width: "100%" } },
        found.length === 0
          ? h("p", { className: "wtp-meta" }, "No additional git folders found under your home directory. Use Choose folder… to pick any location.")
          : [
              h("div", { key: "h", className: "wtp-cand-head", style: { marginTop: 0, marginBottom: 6 } },
                h("h3", null, `Found on your computer · ${found.length}`),
                h("span", { className: "wtp-grow" }),
                found.length > 1 && h("button", { type: "button", className: "wtp-link", onClick: () => { addRoots(found.map((d) => d.path)); setAddedSet(new Set(found.map((d) => d.path))); } }, "Add all")),
              ...found.map((d) => h("div", { key: d.path, className: "wtp-folder-row" },
                h(Icon, { name: "tabler-folder", size: 15 }),
                h("span", { className: "wtp-folder-info" },
                  h("span", { className: "wtp-folder-path" }, d.path),
                  h("span", { className: "wtp-meta" }, [d.repos ? `${d.repos} ${d.repos === 1 ? "repo" : "repos"}` : "", d.worktrees ? `${d.worktrees} ${d.worktrees === 1 ? "worktree" : "worktrees"}` : ""].filter(Boolean).join(" · "))),
                h(Button, { size: "sm", variant: "subtle", disabled: addedSet.has(d.path), onClick: () => addOne(d.path) }, addedSet.has(d.path) ? "Added" : "Add"))),
            ]));
  }

  function Shortcuts({ onClose }) {
    const items = [
      ["/", "Search worktrees"],
      ["n", "New worktree"],
      ["j / k  or  ↑ / ↓", "Move selection"],
      ["Alt + ↑ / ↓", "Reorder a focused project"],
      ["o", "Open in editor"],
      ["c", "Open linked chat (or hand off to Buzz)"],
      ["t", `Open in ${preferredTerminal().name}`],
      ["f", "Reveal in Finder / file manager"],
      ["x", "Toggle checkbox selection"],
      ["⌫ / Delete", "Review selected worktrees"],
      ["Esc", "Close detail or clear selection"],
      ["?", "Toggle shortcuts"],
    ];
    return h(Dialog, {
      open: true, size: "compact", onOpenChange: (open) => { if (!open) onClose(); },
      title: "Keyboard shortcuts",
      actions: h(Button, { variant: "prominent", onClick: onClose }, "Done"),
    },
      h("div", { className: "wtp-shortcuts" }, items.map(([k, desc]) =>
        h("div", { key: k, className: "wtp-shortcut-row" },
          h("span", null, desc),
          h("kbd", { className: "wtp-kbd" }, k)))));
  }

  const Row = React.memo(function Row({ r, flat, compact, board, table, selected, picked, onPick, onSelect, onRemove, onHandoff }) {
    const { app, wt, repo } = r;
    const chat = primaryChat(r.chats);
    const term = preferredTerminal();
    const more = [
      ...(chat ? [{ label: "Open linked chat", onSelect: () => openChat(chat) }] : []),
      ...(!wt.missing ? [
        { label: "Hand off to Buzz…", onSelect: () => onHandoff(r) },
        ...(app ? [{ label: `Open in ${app.name}`, onSelect: () => void openIn(app, wt, repo) }] : []),
        { label: `Open in ${term.name}`, onSelect: () => void terminal(wt) },
        { label: "Show in Finder", onSelect: () => void finder(wt) },
      ] : []),
      ...(r.pr?.url ? [{ label: `Open PR #${r.pr.number}`, onSelect: () => void openUrl(r.pr.url) }] : []),
      { label: "Copy path", onSelect: () => void copyText(wt.path, "path") },
      ...(wt.branch ? [{ label: "Copy branch name", onSelect: () => void copyText(wt.branch, "branch") }] : []),
      { label: "Review cleanup", onSelect: () => onRemove(r) },
    ];
    const pick = e => onPick(wt.path, e.shiftKey);
    const select = e => e.shiftKey || e.metaKey || e.ctrlKey ? pick(e) : onSelect(wt.path);
    const linked = chat && [chat.agentInfo?.name, chat.name].filter(Boolean).join(" in ");
    const hint = [r.title, repo.name, linked || r.source, r.ref, r.label, wt.path].join(" · ");
    const status = r.checking && state.busy ? "Checking…" : r.state === "managed" ? "No changes" : r.label;
    const decision = board && r.pr?.url && ({ "Checks failing": "Failing", "Changes requested": "Changes", "Approved": "Approved" })[status];
    const statusText = board ? ({ error: "Error", missing: "Missing", locked: "Locked", running: "In use" })[r.state]
      || (r.state === "dirty" ? r.dirty + (r.dirty === 1 ? " file" : " files") : r.state === "idle" && r.unpushed > 0 ? "↑ " + r.unpushed : "")
      : status === "No changes" || (compact && status === "In review" && r.pr?.url)
        || (table && ["Merged", "Inactive"].includes(status)) ? "" : status;
    return h("div", { className: ["wtp-row", picked && "wtp-picked"].filter(Boolean).join(" "),
      "data-current": selected, "data-state": r.state, "data-path": wt.path,
      onClick: e => { if (!e.target.closest("button,input")) select(e); } },
      h("label", { className: "wtp-lead", onClick: e => e.stopPropagation(), title: `Select ${r.title}` },
        h("input", { type: "checkbox", checked: picked, "aria-label": `Select ${r.title}`, onClick: pick, onChange: () => {} }),
        h("span", { className: "wtp-source", title: linked || r.source }, chat ? h(Avatar, { chat, px: board ? 20 : compact ? 24 : 36 }) : r.tool?.icon && (ICONS[r.tool.icon] || saved.appIcons[r.tool.id]?.dataUrl)
          ? h(ToolMark, { tool: r.tool }) : h(Icon, { name: "tabler-git-branch", size: 17 }))),
      h("div", { className: "wtp-task" },
        h("button", { type: "button", className: "wtp-name", "aria-pressed": selected, "aria-label": hint, title: hint, onClick: select,
          onDoubleClick: () => app && !wt.missing && void openIn(app, wt, repo) },
          h("b", null, r.title),
          !compact && h("span", { className: "wtp-row-ref" }, flat && h("span", null, repo.name),
            r.ref !== r.title && h("span", null, h(Icon, { name: "tabler-git-branch", size: 14 }), " ", r.ref))),
        r.pr?.url && h("button", { type: "button", className: "wtp-pr-link", title: r.pr.title + " · " + prSummary(r.pr), "aria-label": `Open pull request #${r.pr.number}`, onClick: () => void openUrl(r.pr.url) },
          decision && h("span", { className: "wtp-decision" }, decision), h(PrMark, { pr: r.pr }), !board && h("span", null, "#" + r.pr.number))),
      h("div", { className: "wtp-place" },
        chat ? h("button", { type: "button", className: "wtp-chat", "aria-label": "Open chat with " + linked, title: linked, onClick: () => openChat(chat) },
          h("span", null, chat.name || linked), r.chats.length > 1 && h("span", { title: "More chats in details" }, "+" + (r.chats.length - 1)))
          : !wt.missing && h("button", { type: "button", className: "wtp-pass", "aria-label": `Hand off ${r.title}`,
            title: "Hand off to a Buzz channel", onClick: () => onHandoff(r) }, h(Icon, { name: "tabler-message", size: 14 }), "Hand off")),
      h(table ? "div" : React.Fragment, table ? { className: "wtp-context" } : null,
        table && h("span", { className: "wtp-in", title: tilde(repo.main) }, repo.name),
        h("span", { className: "wtp-c-status", title: status + " · " + r.reason, "data-approved": status === "Approved" || undefined }, statusText)),
      table && h("span", { className: "wtp-c-size" }, size(r.kb) || "—"),
      h("span", { className: "wtp-c-time", title: [r.linkedTime ? "Linked session updated" : "Git or file activity", exact(r.last), size(r.kb)].filter(Boolean).join(" · ") },
        !table && settings().sort === "size" ? size(r.kb) || "—" : r.when || "—"),
      !wt.missing && h("div", { className: "wtp-quick" },
        app && h(IconButton, { label: "Open in " + app.name, onClick: () => void openIn(app, wt, repo) }, h(AppIcon, { app, size: 16 })),
        h(IconButton, { icon: "tabler-folder", label: "Show in Finder", onClick: () => void finder(wt) })),
      h("div", { className: "wtp-row-menu", onClick: e => e.stopPropagation() },
        Menu ? h(Menu, { items: more, "aria-label": `More for ${r.title}`, align: "end" })
          : h(IconButton, { icon: "tabler-chevron-right", label: "Show details", onClick: select })));
  }, (a, b) => a.sig === b.sig && a.selected === b.selected && a.picked === b.picked && a.flat === b.flat && a.compact === b.compact && a.table === b.table && a.board === b.board);

  function Detail({ r, onClose, onRemove, onHandoff }) {
    const { wt, repo, app } = r;
    const apps = state.apps || [];
    const [copied, setCopied] = useState("");
    const [build, setBuild] = useState(null);
    const [info, setInfo] = useState(null);
    const [note, setNote] = useState("");
    const [busy, setBusy] = useState("");
    const managed = r.tool?.id === "conductor";
    const [confirmFree, setConfirmFree] = useState(false);
    const [inspection, setInspection] = useState(null);
    useEffect(() => { setInspection(null); }, [wt.oid, state.scannedAt]);
    const [naming, setNaming] = useState(false);
    const [nickname, setNickname] = useState(saved.names[wt.path] || "");
    const rename = () => {
      if (nickname.trim()) saved.names[wt.path] = nickname.trim().slice(0, 100);
      else delete saved.names[wt.path];
      save(); emit(); setNaming(false);
    };
    const alive = useRef(true);
    useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
    useEffect(() => {
      if (wt.missing) return;
      enqueue(async () => {
        if (!alive.current) return;
        const res = await run(["detail", wt.path], { timeout: 30000 }).catch(() => ({ code: 1 }));
        if (res.code !== 0) { if (alive.current) setNote("Couldn’t load recent activity. Refresh and try again."); return; }
        const [, commitsPart = "", changesPart = ""] = res.out.split(/@@commits\n|@@changes\n/);
        const commits = commitsPart.split("\n").filter(Boolean).map((l) => { const [sha, at, author, ...subject] = l.split("\t"); return { sha, at: Number(at), author, subject: subject.join("\t") }; });
        const changes = changesPart.split("\n").filter(Boolean).map((l) => ({ code: l.slice(0, 2).trim() || "?", path: l.slice(3) }));
        if (alive.current) setInfo({ commits, changes });
      }, { front: true, keep: true });
      if (!managed) enqueue(async () => {
        if (!alive.current) return;
        const res = await run(["build", wt.path], { timeout: 300000 }).catch(() => ({ code: 1 }));
        if (res.code !== 0) { if (alive.current) setBuild(false); return; }
        const dirs = res.out.split("\n").filter(Boolean).map((l) => { const [kb, p] = l.split("\t"); return { kb: Number(kb) || 0, path: p }; });
        if (alive.current) setBuild(dirs);
      }, { keep: true });
      if (r.kb == null) queueSizes([wt], true);
    }, []);
    const buildKb = build ? build.reduce((sum, d) => sum + d.kb, 0) : null;
    const act = async (name, work) => {
      setBusy(name); setNote("");
      try { const message = await work(); if (alive.current && message) setNote(message); }
      catch (error) { if (alive.current) setNote(String(error?.message || error)); }
      finally { if (alive.current) setBusy(""); }
    };
    const copy = async (what, text) => { if (await copyText(text, what)) { setCopied(what); setTimeout(() => alive.current && setCopied(""), 1500); } };
    const free = () => act("free", async () => {
      const kbBefore = buildKb;
      const res = await run(["free", ...worktreeArgs(r), ...build.map((d) => d.path)], { timeout: 300000 });
      if (res.code !== 0) return errorLine(res.out);
      setInspection(null); setBuild([]); queueSizes([wt], true);
      if (kbBefore) showToast("Build folders cleared");
      return "";
    });
    const push = () => act("push", async () => {
      const res = await run(["push", wt.path], { timeout: 120000 });
      void scan({ quiet: true });
      if (res.code === 0) { showToast("Branch pushed"); return ""; }
      return res.out.trim().split("\n").pop() || "Push failed";
    });
    const now = nowSec();
    const term = preferredTerminal();
    const toolAction = toolOpenAction(r.tool, wt, state.toolApps, state.conductorIds);
    const originAction = toolAction && !apps.some(a => a.app === toolAction.app);
    const menuItems = [
      ...(r.chats.length ? [{ label: "Hand off to Buzz…", onSelect: onHandoff }] : []),
      ...apps.filter((a) => originAction || a !== app).map((a) => ({ label: a.name, onSelect: () => void openIn(a, wt, repo) })),
      { label: term.name, onSelect: () => void terminal(wt) },
      { label: "Finder", onSelect: () => void finder(wt) },
    ];
    const inspect = () => act("inspect", async () => {
      setInspection(null);
      const res = await run(["inspect", repo.main, wt.path, wt.branch || "", wt.oid || wt.sha || ""]);
      const [count, ...names] = res.out.trim().split("\n");
      if (res.code !== 0 || !/^CWD \d+$/.test(count)) return errorLine(res.out);
      const paths = names.map(n => n.slice(8));
      setInspection({ running: Number(count.slice(4)), hasIgnored: !!paths.length, ignored: paths.length ? paths.slice(0, 3).join(", ") + (paths.length > 3 ? " and more" : "") : "None found" });
    });
    // Navigation can infer a nearby thread. A request must use this agent's exact link.
    const chat = r.chats[0];
    const step = (key, icon, text, sub, click, label, end) => h("button",
      { key, type: "button", className: "wtp-step", onClick: click, title: label, "aria-label": label + " " + text },
      h("span", { className: "wtp-step-icon" }, icon),
      h("span", { className: "wtp-copy" }, text, sub && h("span", { className: "wtp-meta" }, sub)),
      h(Icon, { name: end || "tabler-copy", size: 15 }));
    const copyStep = (label, icon, text, sub, value) => step(label, h(Icon, { name: icon }), text, sub, () => copy(label, value), "Copy " + label, copied === label ? "tabler-check" : "");
    const [asking, setAsking] = useState(null);
    const blocked = !r.canReview || inspection?.running || inspection?.hasIgnored;
    const canFree = !managed && !busy && !wt.missing && !wt.locked && (wt.oid || wt.sha) && !["working", "running"].includes(r.state);
    const fact = (label, value, warn) => h("div", { className: warn ? "wtp-blocker" : "" }, h("dt", null, label), h("dd", null, value));
    return h("aside", { className: "wtp-detail", "aria-label": r.title, tabIndex: -1,
      ref: el => { if (el && !el.dataset.opened) { el.dataset.opened = "true"; el.focus({ preventScroll: true }); } } },
      h("div", { className: "wtp-dh" }, h("span", { className: "wtp-inline", title: repo.main }, h(Icon, { name: "tabler-folder" }), repo.name),
        h("span", { className: "wtp-grow" }),
        h("button", { type: "button", className: "wtp-link", onClick: () => { setNickname(saved.names[wt.path] || ""); setNaming(!naming); } }, naming ? "Cancel" : "Rename"),
        h(IconButton, { icon: "tabler-x", label: "Close (Esc)", onClick: onClose })),
      naming ? h("form", { onSubmit: e => { e.preventDefault(); rename(); } },
        h("label", null, "Display name on this device",
          h("input", { className: "wtp-input", autoFocus: true, maxLength: 100, placeholder: workTitle(wt, r.pr), value: nickname, onChange: e => setNickname(e.target.value) })),
        h("div", { className: "wtp-line" }, h("span", { className: "wtp-meta" }, "The folder and branch stay the same."), h("span", { className: "wtp-grow" }),
          h("button", { type: "submit", className: "wtp-selbtn" }, nickname.trim() ? "Save" : "Use default")))
        : h("h2", null, r.title),
      h("div", { className: "wtp-facts" },
        ["missing", "locked", "nested", "error", "detached"].includes(r.state) && h("span", null, r.label),
        r.last > 0 && h("span", { title: exact(r.last) }, r.when === "now" ? "Just now" : r.when + " ago"),
        r.kb != null && h("span", null, size(r.kb))),
      !wt.missing && h("div", { className: "wtp-open" },
        !chat && h(Button, { size: "sm", variant: "prominent", onClick: onHandoff }, "Hand off"),
        originAction ? h(Button, { size: "sm", variant: "subtle", title: toolAction.title, onClick: () => void runOpen(toolAction.args, toolAction.appName) },
          h("span", { className: "wtp-inline" }, h(ToolMark, { tool: r.tool, decorative: true }), r.tool.id === "claude" ? "New Claude session" : toolAction.label))
          : app && h(Button, { variant: "subtle", size: "sm", onClick: () => void openIn(app, wt, repo) }, `Open in ${app.name}`),
        Menu ? h(Menu, { items: menuItems, "aria-label": "Open in another app", align: "start" })
          : menuItems.map((item) => h(Button, { key: item.label, size: "sm", variant: "ghost", onClick: item.onSelect }, item.label))),
      h("div", { className: "wtp-location" },
        r.chats.map(c => step(c.channel + c.agent + c.thread, h(Avatar, { chat: c, px: 28 }),
          [c.agentInfo?.name, c.name].filter(Boolean).join(" in "), c.thread ? "Open thread" : "Open chat",
          () => openChat(c), "Open chat", "tabler-chevron-right")),
        copyStep("folder path", "tabler-folder", wt.name,
          h(React.Fragment, null, tilde(wt.path.slice(0, wt.path.lastIndexOf("/"))) || "/", r.tool && h("span", { className: "wtp-source-note" },
            h(ToolMark, { tool: r.tool, decorative: true }), state.conductorIds[wt.path] ? "Conductor workspace" : `Looks like a ${r.source} folder`)), wt.path),
        copyStep(wt.branch ? "branch" : "commit", "tabler-git-branch", r.ref,
          wt.branch ? (!wt.upstream || wt.gone ? "No tracking branch" : wt.upstream !== "origin/" + wt.branch && "Tracking " + wt.upstream) : "This worktree points directly to a commit.", wt.branch || wt.sha),
        r.pr && step("pr", h(PrMark, { pr: r.pr }), `Pull request #${r.pr.number}`, prSummary(r.pr), () => void openUrl(r.pr.url),
          "Open " + r.pr.title, "tabler-external-link")),
      h("section", { className: "wtp-verdict" },
        h("h3", null, "If you remove it"),
        h("p", { role: "status" }, busy === "inspect" || (r.checking && state.busy) ? "Checking…"
          : managed ? "Manage this workspace in Conductor."
          : blocked ? h("span", { className: "wtp-inline" }, h(Icon, { name: "tabler-alert-triangle" }), "Don’t remove this yet.")
          : r.ready ? "Removal deletes the folder. You can keep the branch." : reviewReason(r)),
        !managed && !r.canReview && !["running", "working"].includes(r.state) && !(r.checking && state.busy) && h("p", { className: "wtp-meta" }, r.reason),
        wt.missing && r.canReview && h(Button, { size: "sm", variant: "subtle", onClick: onRemove }, "Review Git record"),
        !wt.missing && !managed && h("dl", null,
          (r.unpushed == null || r.unpushed > 0) && fact("Commits", r.unpushed == null ? "Sync unknown" : `${r.unpushed} unpushed`, r.unpushed > 0),
          (r.dirty == null || r.dirty > 0) && fact("Local changes", r.dirty ?? "Unknown", r.dirty > 0),
          (!inspection || inspection.hasIgnored) && fact("Ignored files", busy === "inspect" ? "Checking…" : inspection?.ignored || "Unchecked", inspection?.hasIgnored),
          (!inspection || inspection.running > 0 || r.state === "working") && fact("Running here", r.state === "working" ? "Agent active" : busy === "inspect" ? "Checking…" : !inspection ? (r.state === "running" ? "In use" : "Unchecked") : inspection.running + (inspection.running === 1 ? " process" : " processes"), inspection?.running || ["working", "running"].includes(r.state))),
        inspection && !inspection.hasIgnored && !inspection.running && !["working", "running"].includes(r.state) &&
          h("p", { role: "status", className: "wtp-meta" }, "No ignored files or running processes detected."),
        !wt.missing && !managed && h("div", { className: "wtp-open" },
          h(Button, { size: "sm", variant: "subtle", loading: busy === "inspect", disabled: !!busy, onClick: inspect }, inspection ? "Check again" : "Check files and processes"),
          r.canReview && !busy && !inspection?.running && h(Button, { size: "sm", variant: "subtle", onClick: onRemove }, "Review cleanup"),
          chat?.agentInfo?.name && chatName(chat.channel) && (r.dirty > 0 || r.unpushed > 0) && r.state !== "working" &&
            h(Button, { size: "sm", variant: "subtle", disabled: !!busy, onClick: () => setAsking(chat) }, `Ask ${chat.agentInfo.name} to wrap up`)),
        note && h("p", { className: "wtp-note", role: "alert" }, note)),
      asking && h(WrapUp, { chat: asking, r, onClose: () => setAsking(null) }),
      info && info.changes.length > 0 && h("section", null, h("h3", null, "Changed files"),
        h("div", { className: "wtp-files" }, info.changes.slice(0, 10).map((c) => h("div", { key: c.path, className: "wtp-file" },
          h("span", { className: "wtp-code", "data-code": c.code[0] }, c.code), h("span", { className: "wtp-branch", title: c.path }, c.path))),
          info.changes.length > 10 && h("div", { className: "wtp-meta" }, `and ${info.changes.length - 10} more`))),
      info && info.commits.length > 0 && h("details", { className: "wtp-history" }, h("summary", null, "Recent commits"),
        info.commits.slice(0, 5).map((c) => h("div", { key: c.sha, className: "wtp-commit" },
          h("span", { className: "wtp-branch" }, c.sha), h("span", { className: "wtp-commit-subject", title: `${c.subject} — ${c.author}` }, c.subject),
          h("span", { className: "wtp-meta", title: exact(c.at) }, ago(now - c.at))))),
      !wt.missing && h("section", null, h("h3", null, "Git and storage"),
        wt.ahead != null && h("p", { className: "wtp-meta" }, `${wt.ahead} ahead · ${wt.behind} behind ${repo.def}`),
        !wt.missing && wt.branch && (r.unpushed > 0 || (!wt.upstream && wt.known && !r.merged)) && h("div", { className: "wtp-line" },
          r.unpushed > 0 ? `${r.unpushed} unpushed ${r.unpushed === 1 ? "commit" : "commits"}` : "Not pushed", h("span", { className: "wtp-grow" }),
          h(Button, { size: "sm", variant: "subtle", loading: busy === "push", disabled: !!busy || r.state === "working", onClick: push }, "Push branch")),
        !managed && h("div", { className: "wtp-line" }, "Build files", h("span", { className: "wtp-grow" }),
          h("span", { className: "wtp-meta" }, build === false ? "Unavailable" : build === null ? "…" : buildKb ? size(buildKb) : "None"),
          buildKb > 0 && h("button", { type: "button", className: "wtp-selbtn wtp-danger", disabled: !canFree, onClick: () => setConfirmFree(true) }, busy === "free" ? "Freeing…" : "Review…"))),
      confirmFree && h(Dialog, {
        open: true, size: "compact", onOpenChange: (open) => { if (!open) setConfirmFree(false); },
        title: `Free ${size(buildKb)}?`,
        description: "Permanently deletes the ignored folders below, including any local files inside. Review their contents before continuing.",
        actions: [h(Button, { key: "c", variant: "subtle", onClick: () => setConfirmFree(false) }, "Cancel"),
          h(Button, { key: "f", variant: "destructive", disabled: !canFree, onClick: () => { setConfirmFree(false); free(); } }, "Delete build files")],
      }, h("div", { className: "wtp-cands" }, build.map((d) => h("div", { key: d.path, className: "wtp-line" },
        h("span", { className: "wtp-branch" }, d.path.replace(/^\.\//, "")), h("span", { className: "wtp-grow" }), h("span", { className: "wtp-meta" }, size(d.kb)))))));
  }

  function WrapUp({ chat, r, onClose }) {
    const [draft, setDraft] = useState(`@${chat.agentInfo.name} Please check ${r.repo.name} (${r.ref}) before cleanup. What still needs saving or finishing? Leave the files and worktree in place.`);
    const [error, setError] = useState("");
    const thread = threadIdOf(chat.thread);
    const send = () => {
      const snap = relay();
      const target = chatTarget(chat);
      try {
        if (!target || target.scope.communityOrigin !== snap?.origin || target.scope.viewer !== snap.viewer ||
          !snap.session.channels.list().channels.some(c => c.id === chat.channel && !c.archived && !c.readOnly && !c.cached))
          return setError("Open the linked community and try again.");
        const messages = snap.session.messages;
        if (thread) messages.reply(chat.channel, thread, draft.trim(), [chat.agent]);
        else messages.send(chat.channel, draft.trim(), [chat.agent]);
        onClose();
        void openChat(chat);
      } catch { setError("Couldn’t queue the request. Check the conversation and try again."); }
    };
    return h(Dialog, { open: true, title: `Ask ${chat.agentInfo.name} to wrap up`,
      description: thread ? `Reply in the linked thread in ${chat.name}.` : `Post a new message in ${chat.name}.`,
      onOpenChange: open => { if (!open) onClose(); },
      actions: [h(Button, { key: "cancel", variant: "subtle", onClick: onClose }, "Cancel"),
        h(Button, { key: "send", variant: "prominent", disabled: !draft.trim(), onClick: send }, "Send request")] },
      h("textarea", { className: "wtp-textarea", "aria-label": "Request", rows: 5, value: draft, onChange: e => setDraft(e.target.value) }),
      error && h("p", { role: "alert", className: "wtp-note" }, error));
  }

  function HandoffDialog({ r, onClose }) {
    const { wt, repo } = r;
    const snap = relay();
    const session = snap?.session;
    const origin = snap?.origin;
    const viewer = snap?.viewer;
    const sourceTool = r.tool && r.tool.id !== "buzz" ? r.tool.name : "";

    const channels = useMemo(() => {
      try {
        const list = session?.channels?.list?.().channels || [];
        const profiles = session?.profiles?.snapshot?.();
        return list
          .filter((c) => c?.id && !c.archived && !c.readOnly && !c.cached && !c.huddle && c.channelType !== "system")
          .map((c) => {
            let label = c.name || "";
            if (!label && c.channelType === "dm" && c.participants?.length) {
              label = c.participants.map((pk) => profiles?.get?.(pk)?.name || agentOf(pk)?.name || pk.slice(0, 8)).join(", ");
            }
            return { ...c, label: label || c.id.slice(0, 8) };
          })
          .sort((a, b) => (b.lastActivityAt || b.updatedAt || 0) - (a.lastActivityAt || a.updatedAt || 0) || a.label.localeCompare(b.label));
      } catch { return []; }
    }, []);

    const { agents, teams } = useMemo(() => {
      try {
        const as = ctx.agents.snapshot();
        const byPk = new Map();
        for (const a of (as.agents || [])) {
          if (a?.pubkey && !a.deleting) byPk.set(a.pubkey, a);
        }
        if (!byPk.size) {
          for (const a of (as.running || [])) {
            if (a?.pubkey && !a.deleting && (!origin || originOf(a.relay) === origin)) byPk.set(a.pubkey, a);
          }
        }
        const agentList = [...byPk.values()].sort((a, b) => (a.name || "").localeCompare(b.name || ""));
        const teamList = (as.teams || [])
          .map((t) => ({ ...t, activeMembers: (t.members || []).filter((pk) => byPk.has(pk)) }))
          .filter((t) => t.activeMembers.length > 0);
        return { agents: agentList, teams: teamList };
      } catch { return { agents: [], teams: [] }; }
    }, []);

    const last = saved.lastHandoff || {};
    const defaultChannel = channels.find((c) => c.id === last.channelId) || channels[0] || null;
    const [channelId, setChannelId] = useState(defaultChannel?.id || "");
    const [chanQuery, setChanQuery] = useState("");
    const selectedChannel = channels.find((c) => c.id === channelId) || null;

    const sortedAgents = useMemo(() => {
      const mem = selectedChannel?.members;
      return [...agents].sort((a, b) => {
        const ia = mem?.includes(a.pubkey) ? 1 : 0;
        const ib = mem?.includes(b.pubkey) ? 1 : 0;
        return ib - ia || (a.name || "").localeCompare(b.name || "");
      });
    }, [agents, selectedChannel]);

    const initialPubkeys = useMemo(() => {
      const validSet = new Set(sortedAgents.map((a) => a.pubkey));
      const prev = Array.isArray(last.agentPubkeys) ? last.agentPubkeys.filter((pk) => validSet.has(pk))
        : last.agentPubkey && validSet.has(last.agentPubkey) ? [last.agentPubkey] : [];
      if (prev.length) return prev;
      return sortedAgents[0] ? [sortedAgents[0].pubkey] : [];
    }, []);
    const [selectedPubkeys, setSelectedPubkeys] = useState(initialPubkeys);
    const selectedAgents = sortedAgents.filter((a) => selectedPubkeys.includes(a.pubkey));

    const mentionPrefix = (list) => list.length ? `${list.map((a) => `@${a.name}`).join(" ")} ` : "";
    const buildDefaultPrompt = (list) => {
      const lines = [
        `${mentionPrefix(list)}Please take over work on this ${sourceTool ? `${sourceTool} ` : ""}worktree:`,
        `- Path: \`${wt.path}\``,
        `- Repo: \`${repo.name}\``,
        `- Branch: \`${r.ref}\``,
        ...(r.label ? [`- Status: ${r.label}`] : []),
        ...(r.pr ? [`- PR: #${r.pr.number} ${r.pr.title} (${r.pr.url})`] : []),
        "",
        `Start by inspecting \`git status\` and recent commits in \`${wt.path}\`, then continue from where the previous session left off.`,
      ];
      return lines.join("\n");
    };

    const [prompt, setPrompt] = useState(() => buildDefaultPrompt(selectedAgents));
    const [sending, setSending] = useState(false);
    const [statusMsg, setStatusMsg] = useState("");
    const [error, setError] = useState("");

    const syncPromptMentions = (prevList, nextList) => {
      const oldPrefix = mentionPrefix(prevList);
      const nextPrefix = mentionPrefix(nextList);
      setPrompt((old) => {
        if (oldPrefix && old.startsWith(oldPrefix)) return `${nextPrefix}${old.slice(oldPrefix.length)}`;
        if (!oldPrefix && nextPrefix) return `${nextPrefix}${old}`;
        return old;
      });
    };

    const toggleAgent = (agent) => {
      const prevList = selectedAgents;
      const nextPks = selectedPubkeys.includes(agent.pubkey)
        ? selectedPubkeys.filter((pk) => pk !== agent.pubkey)
        : [...selectedPubkeys, agent.pubkey];
      const nextList = sortedAgents.filter((a) => nextPks.includes(a.pubkey));
      setSelectedPubkeys(nextPks);
      syncPromptMentions(prevList, nextList);
    };

    const toggleTeam = (team) => {
      const prevList = selectedAgents;
      const allOn = team.activeMembers.every((pk) => selectedPubkeys.includes(pk));
      const nextPks = allOn
        ? selectedPubkeys.filter((pk) => !team.activeMembers.includes(pk))
        : [...new Set([...selectedPubkeys, ...team.activeMembers])];
      const nextList = sortedAgents.filter((a) => nextPks.includes(a.pubkey));
      setSelectedPubkeys(nextPks);
      syncPromptMentions(prevList, nextList);
    };

    const q = chanQuery.trim().toLowerCase();
    const filteredChannels = q ? channels.filter((c) => c.label.toLowerCase().includes(q)) : channels;

    const isInChannel = (pk) => !!(selectedChannel && (selectedChannel.members?.includes(pk) || selectedChannel.participants?.includes(pk)));
    const missingAgents = selectedAgents.filter((a) => !isInChannel(a.pubkey));
    const canAddMember = !!(selectedChannel && selectedChannel.channelType !== "dm" && typeof session?.memberAdditions?.add === "function");
    const canSend = !!(selectedChannel && selectedAgents.length > 0 && prompt.trim() && typeof session?.messages?.send === "function" && (missingAgents.length === 0 || canAddMember));

    const go = async () => {
      if (!canSend || sending) return;
      setSending(true);
      setError("");
      try {
        // Refresh channel & auto-add any selected agents not yet in the channel.
        let ch = session.channels.list().channels.find((c) => c.id === selectedChannel.id) || selectedChannel;
        const toAdd = selectedAgents.filter((a) => !(ch.members?.includes(a.pubkey) || ch.participants?.includes(a.pubkey)));
        if (toAdd.length) {
          if (!canAddMember) throw new Error(`${toAdd.map((a) => a.name).join(", ")} ${toAdd.length === 1 ? "is" : "are"} not in ${selectedChannel.label}`);
          setStatusMsg(toAdd.length === 1 ? `Adding ${toAdd[0].name}…` : `Adding ${toAdd.length} agents…`);
          await Promise.all(toAdd.map((a) => session.memberAdditions.add(selectedChannel.id, a.pubkey)));
          // Wait briefly for the relay-signed roster to confirm all added agents before mentioning.
          for (let i = 0; i < 25; i++) {
            const freshCh = session.channels.list().channels.find((c) => c.id === selectedChannel.id);
            if (freshCh && toAdd.every((a) => freshCh.members?.includes(a.pubkey))) { ch = freshCh; break; }
            await new Promise((res) => setTimeout(res, 200));
          }
        }
        setStatusMsg("Starting conversation…");
        const pks = selectedAgents.map((a) => a.pubkey);
        const messageId = session.messages.send(selectedChannel.id, prompt.trim(), pks);
        saved.lastHandoff = { channelId: selectedChannel.id, agentPubkeys: pks };
        // Optimistically link this worktree to the chosen chat so it shows immediately.
        const list = [...(saved.links[wt.path] || [])];
        const now = nowSec();
        const thread = threadIdOf(messageId);
        for (const agent of selectedAgents) {
          const same = list.find((c) => c.channel === selectedChannel.id && (c.thread || "") === thread && c.agent === agent.pubkey);
          if (same) { same.at = now; same.actions = (same.actions || 1) + 5; }
          else list.unshift({ agent: agent.pubkey, channel: selectedChannel.id, ...(thread ? { thread } : {}), origin, at: now, actions: 10, kind: "handoff" });
        }
        saved.links[wt.path] = list;
        save();
        emit();
        const chanTitle = selectedChannel.channelType === "dm" || selectedChannel.channelType === "solo" ? selectedChannel.label : `#${selectedChannel.label}`;
        const who = selectedAgents.length === 1 ? `@${selectedAgents[0].name}` : `${selectedAgents.length} agents`;
        showToast(`Handed off to ${who} in ${chanTitle}`);
        onClose();
        if (viewer && origin) {
          void Promise.resolve(ctx.navigation.open({
            version: 1,
            kind: "conversation",
            scope: { viewer, communityOrigin: origin },
            channelId: selectedChannel.id,
            ...(typeof messageId === "string" && /^[0-9a-f]{64}$/.test(messageId) ? { messageId } : {}),
          })).then((res) => {
            if (isNavFailure(res)) showToast("Handed off, but couldn’t open chat");
          }).catch(() => {
            showToast("Handed off, but couldn’t open chat");
          });
        }
      } catch (err) {
        setError(String(err?.message || err));
      } finally {
        setSending(false);
        setStatusMsg("");
      }
    };

    const channelPrefix = (c) => c.channelType === "dm" ? "DM" : c.channelType === "solo" ? "Solo" : "#";

    return h(Dialog, {
      open: true,
      preventClose: sending,
      dismissOnOutsideClick: false,
      onOpenChange: (open) => { if (!open && !sending) onClose(); },
      title: "Hand off worktree to Buzz",
      description: "Choose a channel and who should continue the work. Selected agents will join the channel if needed.",
      actions: [
        h(Button, { key: "c", variant: "subtle", disabled: sending, onClick: onClose }, "Cancel"),
        h(Button, { key: "g", variant: "prominent", loading: sending, disabled: !canSend, onClick: go }, statusMsg || "Hand off & open chat"),
      ],
    },
      h("div", { className: "wtp-handoff" },
        h("div", { className: "wtp-handoff-wt" },
          h("div", { className: "wtp-line", style: { minHeight: 0 } },
            h("b", null, r.title),
            h("span", { className: "wtp-tag" }, r.source),
            h("span", { className: "wtp-grow" }),
            r.label && h("span", { className: "wtp-meta" }, r.label)),
          h("span", { className: "wtp-branch" }, `${repo.name} · ${r.ref}`),
          h("span", { className: "wtp-branch" }, tilde(wt.path))),
        !channels.length
          ? h("p", { className: "wtp-note", role: "alert" }, "Connect to a Buzz community with writable channels to hand off this worktree.")
          : !agents.length
            ? h("p", { className: "wtp-note", role: "alert" }, "No agents found in the current community yet. Create or connect an agent in Buzz first.")
            : h(React.Fragment, null,
                h("div", { className: "wtp-ho-step" },
                  h("div", { className: "wtp-set-head" },
                    h("h3", null, "1. Channel"),
                    h("span", { className: "wtp-grow" }),
                    selectedChannel && h("span", { className: "wtp-meta" }, `${channelPrefix(selectedChannel) === "#" ? "#" : ""}${selectedChannel.label}`)),
                  channels.length > 6 && h("input", {
                    type: "text",
                    className: "wtp-input",
                    style: { marginBottom: 6 },
                    value: chanQuery,
                    placeholder: "Search channels…",
                    "aria-label": "Search channels",
                    autoComplete: "off",
                    autoCorrect: "off",
                    autoCapitalize: "off",
                    spellCheck: false,
                    onChange: (e) => setChanQuery(e.target.value),
                  }),
                  h("div", { className: "wtp-ho-list", role: "listbox", "aria-label": "Channels" },
                    filteredChannels.length === 0
                      ? h("p", { className: "wtp-meta", style: { padding: "6px 8px" } }, "No matching channels.")
                      : filteredChannels.slice(0, 40).map((c) => {
                          const on = c.id === selectedChannel?.id;
                          const pref = channelPrefix(c);
                          return h("button", {
                            key: c.id,
                            type: "button",
                            role: "option",
                            "aria-selected": on,
                            className: on ? "wtp-ho-item wtp-ho-on" : "wtp-ho-item",
                            onClick: () => setChannelId(c.id),
                          },
                            h("span", { className: "wtp-ho-pref" }, pref),
                            h("span", { className: "wtp-ho-name" }, c.label),
                            on && h(Icon, { name: "tabler-check", size: 14 }));
                        }))),
                h("div", { className: "wtp-ho-step" },
                  h("div", { className: "wtp-set-head" },
                    h("h3", null, teams.length ? "2. Team or agents" : "2. Agent(s)"),
                    h("span", { className: "wtp-grow" }),
                    h("span", { className: "wtp-meta" }, selectedAgents.length ? `${selectedAgents.length} selected` : "Select at least one")),
                  teams.length > 0 && h("div", { className: "wtp-ho-teams", role: "group", "aria-label": "Agent teams" },
                    teams.map((t) => {
                      const allOn = t.activeMembers.every((pk) => selectedPubkeys.includes(pk));
                      return h("button", {
                        key: t.id,
                        type: "button",
                        "aria-pressed": allOn,
                        className: allOn ? "wtp-ho-team wtp-ho-on" : "wtp-ho-team",
                        onClick: () => toggleTeam(t),
                      }, h("span", null, t.name), h("span", { className: "wtp-meta" }, `${t.activeMembers.length}`));
                    })),
                  h("div", { className: "wtp-ho-agents", role: "listbox", "aria-label": "Agents", "aria-multiselectable": true },
                    sortedAgents.map((a) => {
                      const on = selectedPubkeys.includes(a.pubkey);
                      const inCh = isInChannel(a.pubkey);
                      return h("button", {
                        key: a.pubkey,
                        type: "button",
                        role: "option",
                        "aria-selected": on,
                        className: on ? "wtp-ho-agent wtp-ho-on" : "wtp-ho-agent",
                        onClick: () => toggleAgent(a),
                      },
                        h("span", { className: "wtp-av", style: { width: 22, height: 22 } },
                          a.picture ? h("img", { src: a.picture, alt: "" }) : (a.name || "?").slice(0, 1).toUpperCase()),
                        h("span", { className: "wtp-ho-name" }, a.name),
                        h("span", { className: "wtp-meta" }, inCh ? "In channel" : selectedChannel?.channelType === "dm" ? "Not in DM" : "Will join"),
                        on && h(Icon, { name: "tabler-check", size: 13 }));
                    }))),
                h("div", { className: "wtp-ho-step" },
                  h("h3", null, "3. Handoff prompt"),
                  h("textarea", {
                    className: "wtp-textarea",
                    rows: 5,
                    value: prompt,
                    "aria-label": "Handoff prompt",
                    onChange: (e) => setPrompt(e.target.value),
                  }))),
        error && h("p", { className: "wtp-note", role: "alert" }, error)));
  }

  function NewWorktree({ repos, preferred, onClose, onCreated }) {
    const sortedRepos = useMemo(() => [...repos].sort((a, b) => (b.wts.length > 0) - (a.wts.length > 0) || a.name.localeCompare(b.name)), [repos]);
    const [repo, setRepo] = useState(preferred || sortedRepos[0]);
    const [branch, setBranch] = useState("");
    const [folder, setFolder] = useState(null); // null: follow the branch name
    const [openAfter, setOpenAfter] = useState(settings().openNew);
    const [working, setWorking] = useState(false);
    const [pickingDir, setPickingDir] = useState(false);
    const [error, setError] = useState("");
    const parent = useMemo(() => {
      if (!repo) return "";
      const counts = {};
      for (const wt of repo.wts) {
        if (wt.missing || toolOf(wt, [])) continue;
        const dir = wt.path.slice(0, wt.path.lastIndexOf("/"));
        counts[dir] = (counts[dir] || 0) + 1;
      }
      const best = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0];
      return tilde(best || `${repo.main.slice(0, repo.main.lastIndexOf("/"))}/${repo.name}-worktrees`);
    }, [repo]);
    const name = branch.trim().split("/").pop().replace(/[^A-Za-z0-9._-]+/g, "-");
    const [destination, setDestination] = useState("");
    const path = folder ?? (name ? `${destination || parent}/${name}` : "");
    const app = repo && defaultApp(repo);
    const branchError = /\s|^-/.test(branch.trim()) ? "Remove spaces and any leading dash." :
      repo?.wts.some(w => w.branch && w.branch === branch.trim()) ? "This branch already has a worktree in this repository." : "";
    const folderError = path && !/^(\/|~\/)/.test(path) ? "Start the path with / or ~/." : "";
    const valid = repo && branch.trim() && path && !branchError && !folderError;
    const browseDest = async () => {
      setPickingDir(true);
      try {
        const picked = await pickFolders("single", "Choose parent folder for new worktree");
        if (picked[0]) { setDestination(picked[0]); setFolder(null); }
      } finally { setPickingDir(false); }
    };
    const pickRepoRoot = async () => {
      setPickingDir(true);
      try {
        const picked = await pickFolders("single", "Choose a folder containing a git repository");
        if (picked[0]) {
          addRoots([picked[0]]);
          onClose();
        }
      } finally { setPickingDir(false); }
    };
    const go = async () => {
      if (!valid || working || pickingDir) return;
      setWorking(true); setError("");
      const res = await run(["add", repo.main, path, branch.trim()], { timeout: 180000 }).catch(() => ({ code: 1, out: "Couldn’t start Git. Try again." }));
      if (res.code !== 0) { setWorking(false); setError(res.out.trim().split("\n").pop() || "Couldn’t create the worktree"); return; }
      setSetting({ openNew: openAfter });
      await rescan();
      const made = allWts().find((w) => w.branch === branch.trim() && w.common === repo.common);
      if (!made) { setWorking(false); setError("Created. Refresh Worktrees to locate it."); return; }
      onCreated(made);
      if (openAfter && app) void openIn(app, made, repo);
      onClose();
    };
    return h(Dialog, {
      open: true, preventClose: working, dismissOnOutsideClick: false, onOpenChange: (open) => { if (!open && !working) onClose(); },
      title: "New worktree",
      description: repo ? `New branches start from ${repo.def || "the current commit"}. Existing branches keep their commits.` : "Choose a folder containing a git repository first.",
      actions: [h(Button, { key: "c", variant: "subtle", disabled: working, onClick: onClose }, "Cancel"),
        repo
          ? h(Button, { key: "n", variant: "prominent", loading: working, disabled: !valid || pickingDir, onClick: go }, "Create")
          : h(Button, { key: "p", variant: "prominent", loading: pickingDir, onClick: pickRepoRoot }, "Choose folder…")],
    },
      repo && h("div", { className: "wtp-form", onKeyDown: (e) => { if (e.key === "Enter" && e.target.tagName === "INPUT" && !e.nativeEvent.isComposing) { e.preventDefault(); void go(); } } },
        h("div", null, h("div", { className: "wtp-line" },
          h(Choice, { name: "Repository", value: repo.common, options: sortedRepos.map(item => [item.common, repoLabel(item, sortedRepos)]),
            change: key => { setRepo(sortedRepos.find(item => item.common === key)); setDestination(""); setFolder(null); setError(""); } }),
          h("span", { className: "wtp-grow" }),
          h(Button, { size: "sm", variant: "ghost", loading: pickingDir, onClick: pickRepoRoot }, "Add folder…")),
          h("div", { className: "wtp-branch", title: repo.main }, tilde(repo.main))),
        h(Field, { label: "Branch", error: branchError || error || undefined }, h(Input, { value: branch, onValueChange: (v) => { setBranch(v); setError(""); }, placeholder: "name/short-description" })),
        h(Field, { label: "Folder", error: folderError || undefined },
          h("div", { className: "wtp-input-row" },
            h("div", { className: "wtp-grow" }, h(Input, { value: path, onValueChange: value => { setFolder(value); setError(""); }, placeholder: `${destination || parent}/…` })),
            h(Button, { size: "sm", variant: "subtle", loading: pickingDir, onClick: browseDest }, "Browse…"))),
        app && h(Switch, { checked: openAfter, onCheckedChange: setOpenAfter, label: `Open in ${app.name} when ready` })));
  }

  function Cleanup({ rows, targets, direct, scoped, onClose }) {
    // Freeze the scope, never the safety facts. A refresh can revoke a choice but cannot add one.
    const identity = r => JSON.stringify([...reviewArgs(r), r.ready]);
    const [scope] = useState(() => new Map(targets.map(r => [r.wt.path, identity(r)])));
    const [picked, setPicked] = useState(new Set());
    const [checks, setChecks] = useState(null);
    const [outcomes, setOutcomes] = useState(null);
    const [busy, setBusy] = useState("");
    const [notice, setNotice] = useState("");
    const [history, setHistory] = useState(false);
    const available = rows.filter(r => scope.has(r.wt.path));
    const eligible = r => (r.ready || direct && r.canReview) && scope.get(r.wt.path) === identity(r) && state.phase === "ready";
    const candidates = available.filter(eligible);
    const kept = available.filter(r => !eligible(r) && (r.quiet || direct || scoped));
    const [more, setMore] = useState(false);
    const [moreKept, setMoreKept] = useState(false);
    const chosen = candidates.filter(r => picked.has(r.wt.path));
    const checked = chosen.filter(r => checks?.get(r.wt.path)?.copy);
    const total = checked.reduce((sum, r) => sum + (r.kb || 0), 0);
    const valid = checked.length > 0 && checked.length === picked.size && !busy;
    const [keep, setKeep] = useState(true);
    const deletable = checked.length > 0 && checked.every(r => r.ready && r.wt.ahead === 0 &&
      r.repo.def?.startsWith("origin/") && r.repo.def !== "origin/" + r.wt.branch);
    const recordsOnly = checked.length > 0 && checked.every(r => r.wt.missing);
    const titleRef = useRef(null);
    useEffect(() => { titleRef.current?.focus(); }, [history, outcomes]);
    const toggle = path => setPicked(old => {
      const next = new Set(old);
      if (next.has(path)) next.delete(path); else next.add(path);
      return next;
    });
    const verify = async (r, action) => {
      if (state.phase !== "ready" || !allWts().some(w => w.path === r.wt.path && w.branch === r.wt.branch &&
          (w.oid || w.sha) === (r.wt.oid || r.wt.sha) && !w.locked && w.missing === r.wt.missing))
        return { error: "The worktree changed. Refresh and review it again." };
      if ((saved.links[r.wt.path] || []).some(chat => ["working", "waiting", "error"].includes(workOf(chat)?.state)))
        return { error: "A linked agent needs attention." };
      try {
        const args = [action, ...reviewArgs(r)];
        if (action === "remove") args.push(checks.get(r.wt.path).copy, deletable && !keep ? "delete" : "keep");
        const res = await run(args, { timeout: 120000 });
        if (res.code !== 0) return { error: errorLine(res.out) };
        if (action === "remove") return { removed: true, deleted: res.out.trim() === "branch-deleted" };
        const [ok, oid, flag] = res.out.trim().split(" ");
        return ok === "OK" && oid === (r.wt.oid || r.wt.sha) && (r.wt.missing ? flag === "missing" : ["yes", "no"].includes(flag))
          ? { copy: flag } : { error: "Could not verify this worktree." };
      } catch { return { error: "Couldn’t finish the check. Refresh before trying again." }; }
    };
    const review = async () => {
      if (!chosen.length || busy) return;
      const results = new Map();
      for (const r of chosen) {
        setBusy(`Checking ${results.size + 1} of ${chosen.length}…`);
        results.set(r.wt.path, await verify(r, "check"));
      }
      setKeep(true); setChecks(results); setBusy("");
    };
    const restoreArgs = entry => [entry.repo, entry.path, entry.branch, entry.oid, entry.deleted ? "recreate" : "keep"];
    const remove = async () => {
      if (!valid) return;
      const results = [];
      for (const r of checked) {
        setBusy(`Removing ${results.length + 1} of ${checked.length}…`);
        const result = await verify(r, "remove");
        const entry = { title: r.title, path: r.wt.path, repo: r.repo.main, branch: r.wt.branch, oid: r.wt.oid || r.wt.sha, ...result };
        if (entry.removed) {
          entry.nickname = saved.names[entry.path];
          entry.links = saved.links[entry.path];
          // Keep the existing on-disk format. The open results include the entire batch.
          const record = { title: entry.title, path: entry.path, nickname: entry.nickname, links: entry.links, args: restoreArgs(entry) };
          saved.removed = [record, ...saved.removed.filter(x => x.path !== entry.path)].slice(0, 30);
          delete saved.names[entry.path];
          save();
        }
        results.push(entry);
      }
      setOutcomes(results); setChecks(null); setPicked(new Set());
      await rescan(); setBusy("");
    };
    const restore = async entry => {
      setBusy("Restoring…"); setNotice("");
      try {
        const res = await run(["restore", ...restoreArgs(entry)], { timeout: 120000 });
        if (res.code !== 0) { setNotice(errorLine(res.out)); return; }
        saved.removed = saved.removed.filter(x => x.path !== entry.path);
        setOutcomes(items => items?.map(x => x === entry ? { ...x, restored: true } : x) || null);
        if (entry.nickname) saved.names[entry.path] = entry.nickname;
        if (entry.links) saved.links[entry.path] = entry.links;
        save(); setNotice(`Restored ${entry.path}`);
        await rescan();
      } catch { setNotice("Couldn’t verify the restore. Refresh Worktrees before retrying."); }
      finally { setBusy(""); }
    };
    const item = (r, enabled) => h(enabled ? "label" : "div", { key: r.wt.path, className: "wtp-review-row" },
      enabled ? h("input", { type: "checkbox", disabled: !!busy, checked: picked.has(r.wt.path), onChange: () => toggle(r.wt.path) })
        : h(Icon, { name: "tabler-git-branch" }),
      h("span", { className: "wtp-review-copy", title: r.wt.path },
        h("b", null, r.title),
        h("span", { className: "wtp-meta" }, r.repo.name + " · ",
          r.checking && state.busy ? "Still checking…" : enabled ? (r.ready ? (r.merged ? "Merged in #" + r.pr.number : "In default branch") : reviewReason(r)) : r.ready ? "Refresh and review again." : r.reason)),
      h("span", { className: "wtp-c-size" }, size(r.kb)),
      !enabled && h(Button, { size: "sm", variant: "subtle", disabled: !!busy, onClick: () => onClose(r) }, "Review"));
    const entries = outcomes || saved.removed.map(({ args: [repo, path, branch, oid, mode], ...entry }) =>
      ({ ...entry, repo, path, branch, oid, deleted: mode === "recreate" }));
    const back = () => { if (!busy && !checks) onClose(); };
    return h("div", { className: "wtp-review", onKeyDown: e => { if (e.key === "Escape" && !checks) back(); } },
      h("div", { className: "wtp-review-head" },
        h(Button, { variant: "ghost", size: "sm", onClick: back, disabled: !!busy }, "← Worktrees"),
        h("span", { className: "wtp-grow" }),
        !outcomes && (history || saved.removed.length > 0) && h(Button, { size: "sm", variant: "subtle", disabled: !!busy, onClick: () => { setHistory(!history); setNotice(""); } }, history ? "Back to review" : "Recently removed")),
      h("div", { className: "wtp-review-body" },
        h("h2", { tabIndex: -1, ref: titleRef }, outcomes ? "Cleanup results" : history ? "Recently removed" : "Clean up"),
        h("p", { className: "wtp-meta" }, outcomes || history
          ? "Restore needs the original commit and a free path. Ignored files won’t come back."
          : (scoped ? "Showing filtered worktrees. " : "") + "Choose worktrees to check. You’ll review the results before removal."),
        notice && h("p", { role: "status" }, notice),
        outcomes || history ? entries.map(entry => h("div", { className: "wtp-review-row", key: entry.path },
          h("span", { className: "wtp-review-copy" }, h("b", null, entry.title), h("span", { className: "wtp-branch" }, entry.path),
            h("span", { className: "wtp-meta" }, entry.error || (entry.restored ? "Restored"
              : entry.deleted ? "Removed · restore will recreate the local branch" : entry.branch ? "Removed · branch kept" : "Removed · commit kept"))),
          !entry.error && !entry.restored && h(Button, { variant: "subtle", size: "sm", disabled: !!busy, onClick: () => restore(entry) }, "Restore worktree")))
          : h(React.Fragment, null,
            h("div", { className: "wtp-line" }, h("h3", null, direct ? "Selected for review" : "Finished"),
              candidates.length > 1 && h(Button, { size: "sm", variant: "ghost", disabled: !!busy,
                onClick: () => setPicked(new Set(chosen.length === candidates.length ? [] : candidates.map(r => r.wt.path))) },
                chosen.length === candidates.length ? "Deselect all" : `Select all ${candidates.length}`)),
            candidates.length ? candidates.slice(0, more ? candidates.length : 8).map(r => item(r, true))
              : h("p", { className: "wtp-meta" }, "No worktrees qualify for removal in this view."),
            candidates.length > 8 && h(Button, { size: "sm", variant: "ghost", onClick: () => setMore(!more) }, more ? "Show fewer" : `Show ${candidates.length - 8} more`),
            h("div", { className: "wtp-review-foot" },
              candidates.length > 0 && h(Button, { variant: "prominent", disabled: !chosen.length || !!busy, onClick: review }, chosen.length ? `Review ${chosen.length}` : "Review selection"),
              h(Button, { variant: "subtle", disabled: !!busy, onClick: back }, "Cancel"),
              h("span", { role: "status", className: "wtp-meta" }, busy || (chosen.length ? `${chosen.length} selected` : "Nothing selected"))),
            kept.length > 0 && h(React.Fragment, null,
              h("h3", null, "Look at these first"),
              kept.slice(0, moreKept ? kept.length : 4).map(r => item(r, false)),
              kept.length > 4 && h(Button, { size: "sm", variant: "ghost", onClick: () => setMoreKept(!moreKept) }, moreKept ? "Show fewer" : `Show ${kept.length - 4} more`))),
      (history || outcomes) && h("div", { className: "wtp-review-foot" },
        h(Button, { variant: "subtle", disabled: !!busy, onClick: back }, "Done"), h("span", { role: "status" }, busy))),
      checks && h(Dialog, {
        open: true, preventClose: !!busy, onOpenChange: open => { if (!open && !busy) setChecks(null); },
        title: valid ? recordsOnly ? "Clear missing Git records?" : `Remove ${checked.length} worktree${checked.length === 1 ? "" : "s"}?` : busy || "Keep these worktrees",
        description: valid ? recordsOnly ? "The folders are missing. Git will forget only the listed paths. Branches stay."
          : `Deletes selected folders${total ? " (about " + size(total) + ")" : ""} after a final check. ${deletable && !keep ? "Git will also try to delete the merged local branches." : "Local branches stay."} Buzz chats stay.`
          : busy ? undefined : "One or more checks failed. No folders will be removed. Change the selection and try again.",
        actions: [h(Button, { key: "back", variant: "subtle", disabled: !!busy, onClick: () => setChecks(null) }, "Cancel"),
          !!valid && h(Button, { key: "remove", variant: "destructive", onClick: remove }, recordsOnly ? "Clear records" : `Remove ${checked.length}`)],
      }, h("div", { className: "wtp-cands" }, [...checks].map(([path, check]) => {
        const r = checked.find(x => x.wt.path === path);
        return h("div", { className: "wtp-review-copy", key: path },
          h("b", null, r?.title || "Kept"),
          r && h("span", { className: "wtp-meta" }, r.repo.name + " · " + r.ref),
          h("span", { className: "wtp-branch" }, path),
          h("span", { className: check.error || !r ? "wtp-note" : "wtp-meta" },
            check.error || (!r ? "The worktree changed." : r.wt.missing ? reviewReason(r) : `${reviewReason(r)} No local edits or nested worktrees found.`)),
          check.copy === "yes" && h("span", { className: "wtp-meta" }, "Deletes local.properties. The main folder has an identical copy."));
      }), valid && deletable && h(Switch, { label: "Keep branches", checked: keep, onCheckedChange: setKeep }))));
  }

  function Settings({ onClose }) {
    const s = settings();
    const initialRoots = useMemo(() => effectiveRoots(), []);
    const [roots, setRoots] = useState(initialRoots);
    const [manualPath, setManualPath] = useState("");
    const [picking, setPicking] = useState(false);
    const [discovering, setDiscovering] = useState(false);
    const [suggestions, setSuggestions] = useState(null);
    const [days, setDays] = useState(String(s.staleDays));
    const [prefEditor, setPrefEditor] = useState(s.preferredEditor || "auto");
    const [prefTerminal, setPrefTerminal] = useState(s.preferredTerminal || "auto");
    const apps = state.apps || [];
    const terms = state.terminals || [];

    const statsFor = (rootPath) => {
      const normalized = cleanRoot(rootPath);
      const exists = state.rootsStatus[rootPath] ?? state.rootsStatus[normalized];
      const matchingRepos = (state.allRepos || []).filter((repo) => {
        const m = tilde(repo.main);
        return m === normalized || m.startsWith(`${normalized}/`);
      });
      const wtCount = matchingRepos.reduce((sum, repo) => sum + repo.wts.length, 0);
      return { exists, repoCount: matchingRepos.length, wtCount };
    };

    const appendRoots = (incoming) => {
      const cleaned = incoming.map(cleanRoot).filter(Boolean);
      if (!cleaned.length) return;
      setRoots((old) => {
        const next = [...old];
        for (const p of cleaned) if (!next.includes(p)) next.push(p);
        return next;
      });
    };

    const removeRoot = (target) => setRoots((old) => old.filter((r) => r !== target));

    const browse = async () => {
      setPicking(true);
      try {
        const picked = await pickFolders("multi", "Choose folder(s) with git repositories");
        appendRoots(picked);
      } finally { setPicking(false); }
    };

    const runDiscover = async () => {
      setDiscovering(true);
      try {
        const found = await discoverFolders();
        setSuggestions(found);
      } finally { setDiscovering(false); }
    };

    const addManual = () => {
      const p = cleanRoot(manualPath);
      if (!p) return;
      appendRoots([p]);
      setManualPath("");
    };

    const visibleSuggestions = suggestions ? suggestions.filter((d) => !roots.includes(d.path)).slice(0, 8) : null;

    const done = () => {
      const list = [...new Set(roots.map(cleanRoot).filter(Boolean))];
      const n = Math.min(365, Math.max(1, parseInt(days, 10) || 14));
      const changed = JSON.stringify(list) !== JSON.stringify(initialRoots);
      saved.settings = {
        ...saved.settings,
        roots: list.length ? list : DEFAULT_ROOTS,
        staleDays: n,
        preferredEditor: prefEditor,
        preferredTerminal: prefTerminal,
      };
      save();
      emit();
      if (changed) void scan({ force: true });
      showToast("Settings saved");
      onClose();
    };

    const editorLabel = prefEditor === "auto" ? "Remember per repo" : (apps.find((a) => a.id === prefEditor)?.name || "Remember per repo");
    const terminalLabel = prefTerminal === "auto" ? `Auto (${preferredTerminal().name})` : (terms.find((t) => t.id === prefTerminal)?.name || "Terminal");

    return h(Dialog, {
      open: true, onOpenChange: (open) => { if (!open) onClose(); }, title: "Worktrees settings",
      actions: [h(Button, { key: "c", variant: "subtle", onClick: onClose }, "Cancel"), h(Button, { key: "s", variant: "prominent", onClick: done }, "Save")],
    },
      h("div", { className: "wtp-settings" },
        h("div", { className: "wtp-set-head" },
          h("h3", null, "Watched folders"),
          h("span", { className: "wtp-grow" }),
          h("button", { type: "button", className: "wtp-link", onClick: () => setRoots(DEFAULT_ROOTS.filter((r) => state.rootsStatus[r] === true)) }, "Reset defaults")),
        h("p", { className: "wtp-meta", style: { marginBottom: 8 } }, "Each folder and the repositories directly inside it are scanned."),
        h("div", { className: "wtp-folder-list" },
          roots.length === 0
            ? h("p", { className: "wtp-meta", style: { padding: "8px 4px" } }, "No folders selected yet. Choose a folder or click Auto-detect below.")
            : roots.map((r) => {
              const st = statsFor(r);
              const detailText = st.exists === false ? "Folder not found"
                : st.wtCount > 0 ? `${st.repoCount} ${st.repoCount === 1 ? "repo" : "repos"} · ${st.wtCount} ${st.wtCount === 1 ? "worktree" : "worktrees"}`
                : st.repoCount > 0 ? `${st.repoCount} ${st.repoCount === 1 ? "repo" : "repos"} · no worktrees yet`
                : "Watched";
              return h("div", { key: r, className: "wtp-folder-row" },
                h(Icon, { name: "tabler-folder", size: 15 }),
                h("span", { className: "wtp-folder-info" },
                  h("span", { className: "wtp-folder-path", title: r }, r),
                  h("span", { className: st.exists === false ? "wtp-meta wtp-danger" : "wtp-meta" }, detailText)),
                h(IconButton, { icon: "tabler-x", label: `Remove ${r}`, onClick: () => removeRoot(r) }));
            })),
        h("div", { className: "wtp-inline", style: { marginTop: 10, flexWrap: "wrap" } },
          h(Button, { size: "sm", variant: "prominent", loading: picking, onClick: browse }, "Choose folder…"),
          h(Button, { size: "sm", variant: "subtle", loading: discovering, onClick: runDiscover }, discovering ? "Scanning…" : "Auto-detect")),
        visibleSuggestions && h("div", { className: "wtp-discover" },
          visibleSuggestions.length === 0
            ? h("p", { className: "wtp-meta" }, "All detected git folders are already in your list.")
            : [
                h("div", { key: "h", className: "wtp-cand-head", style: { marginTop: 0, marginBottom: 4 } },
                  h("h3", null, `Found on your computer · ${visibleSuggestions.length}`),
                  h("span", { className: "wtp-grow" }),
                  visibleSuggestions.length > 1 && h("button", { type: "button", className: "wtp-link", onClick: () => appendRoots(visibleSuggestions.map((d) => d.path)) }, "Add all")),
                ...visibleSuggestions.map((d) => h("div", { key: d.path, className: "wtp-folder-row" },
                  h(Icon, { name: "tabler-folder", size: 15 }),
                  h("span", { className: "wtp-folder-info" },
                    h("span", { className: "wtp-folder-path" }, d.path),
                    h("span", { className: "wtp-meta" }, [d.repos ? `${d.repos} ${d.repos === 1 ? "repo" : "repos"}` : "", d.worktrees ? `${d.worktrees} ${d.worktrees === 1 ? "worktree" : "worktrees"}` : ""].filter(Boolean).join(" · "))),
                  h(Button, { size: "sm", variant: "subtle", onClick: () => appendRoots([d.path]) }, "Add"))),
              ]),
        h("div", { className: "wtp-input-row", style: { marginTop: 10 } },
          h("input", {
            type: "text",
            className: "wtp-input wtp-grow",
            value: manualPath,
            placeholder: "Or type a path (e.g. ~/work/repos)…",
            "aria-label": "Add folder path",
            autoComplete: "off",
            autoCorrect: "off",
            autoCapitalize: "off",
            spellCheck: false,
            onChange: (e) => setManualPath(e.target.value),
            onKeyDown: (e) => { if (e.key === "Enter") { e.preventDefault(); addManual(); } },
          }),
          h(Button, { size: "sm", variant: "subtle", disabled: !manualPath.trim(), onClick: addManual }, "Add")),
        h("div", { className: "wtp-set-divider" }),
        apps.length > 0 && h("div", { className: "wtp-line" },
          h("span", null, "Default editor"),
          h("span", { className: "wtp-grow" }),
          Menu
            ? h(Menu, { label: editorLabel, align: "end", items: [
                { label: "Remember per repo", onSelect: () => setPrefEditor("auto") },
                ...apps.map((a) => ({ label: a.name, onSelect: () => setPrefEditor(a.id) })),
              ] })
            : h("span", { className: "wtp-meta" }, editorLabel)),
        terms.length > 1 && h("div", { className: "wtp-line" },
          h("span", null, "Terminal app"),
          h("span", { className: "wtp-grow" }),
          Menu
            ? h(Menu, { label: terminalLabel, align: "end", items: [
                { label: "Auto", onSelect: () => setPrefTerminal("auto") },
                ...terms.map((t) => ({ label: t.name, onSelect: () => setPrefTerminal(t.id) })),
              ] })
            : h("span", { className: "wtp-meta" }, terminalLabel)),
        h("div", { className: "wtp-line", style: { marginTop: 4 } },
          h("span", null, "Keep in Recent for"),
          h("span", { className: "wtp-grow" }),
          h("div", { className: "wtp-seg", role: "group", "aria-label": "Inactivity threshold" },
            [3, 7, 10, 14, 30].map((d) => h("button", { key: d, type: "button", "aria-pressed": Number(days) === d, onClick: () => setDays(String(d)) }, `${d}d`))),
          h("input", {
            type: "number",
            min: 1,
            max: 365,
            className: "wtp-input wtp-days",
            value: days,
            "aria-label": "Custom inactivity days",
            onChange: (e) => setDays(e.target.value),
          })),
        pluginUpdates && (() => {
          const u = state.update;
          const src = installSource();
          const folderOnly = src === "folder";
          const canCheck = !folderOnly && u.status !== "disabled" && u.status !== "unavailable" && typeof pluginUpdates.refresh === "function";
          const statusLine = u.available ? "Update available on GitHub"
            : state.checkingUpdate || u.status === "checking" ? "Checking GitHub for updates…"
            : u.error ? u.error
            : folderOnly ? "Installed from a local folder (GitHub installs check automatically)"
            : u.status === "disabled" ? "Update checks are off in Buzz Settings → Plugins"
            : u.checkedAt ? `Up to date · checked ${ago(nowSec() - u.checkedAt)} ago`
            : "Checks GitHub automatically";
          const checkNow = async () => {
            const next = await refreshPluginUpdates(true);
            if (next.available) showToast("Update available for Worktrees");
            else if (!next.error) showToast("Worktrees is up to date");
          };
          return [
            h("div", { key: "ud", className: "wtp-set-divider" }),
            h("div", { key: "ur", className: "wtp-line" },
              h("div", { className: "wtp-folder-info" },
                h("span", null, "Plugin updates"),
                h("span", { className: u.error ? "wtp-meta wtp-danger" : "wtp-meta" }, statusLine)),
              u.available
                ? h(Button, { size: "sm", variant: "prominent", loading: state.updating, onClick: () => { onClose(); void applyPluginUpdate(); } }, "Update now")
                : canCheck && h(Button, { size: "sm", variant: "subtle", loading: state.checkingUpdate || u.status === "checking", onClick: () => void checkNow() }, "Check now")),
          ];
        })(),
        h("p", { className: "wtp-meta", style: { marginTop: 14 } },
          "Repository scanning and agent chat matching run locally on this device. PR status uses gh, pushes/fetches contact git remotes, and Hand off posts your prompt to the channel you pick.")));
  }

  // ----- sidebar: recent worktrees with chats, from what was already learned (no work) -----
  const sections = ctx.reflect?.get?.("sidebarSections");
  const small = (name) => h("span", { style: { display: "inline-flex", width: 16, height: 16 }, "aria-hidden": true, dangerouslySetInnerHTML: { __html: (ICONS[name] || "").replace("<svg", '<svg width="16" height="16"') } });
  const sidebarLabel = (path, fallback) => {
    for (const repo of state.repos) {
      const wt = repo.wts.find(w => w.path === path);
      if (wt) {
        return workTitle(wt, saved.prs[repo.common]?.byBranch?.[wt.branch], saved.names[path]);
      }
    }
    return saved.names[path] || fallback;
  };
  const recentLinks = () => Object.entries(saved.links)
    .map(([path, chats]) => ({ path, chat: primaryChat(chats) }))
    .filter((r) => r.chat)
    .sort((a, b) => b.chat.at - a.chat.at)
    .slice(0, 4);
  const NavItem = hostUi?.NavigationItem;
  if (typeof sections?.registerCard === "function") {
    function SidebarCard({ target, open }) {
      useSyncExternalStore(subscribe, () => state.version);
      const [preferredPath, setPreferredPath] = useState("");
      const recent = recentLinks();
      const channelKey = recent.map((r) => r.chat.channel).join(",");
      useEffect(() => watchActivity(recent.map((r) => r.chat.channel)), [channelKey]);
      if (!recent.length) return null;
      const now = nowSec();
      const selectedPath = selectSidebarPath(recent, target, preferredPath);
      const nameCounts = {};
      for (const r of recent) {
        const n = r.path.split("/").pop();
        nameCounts[n] = (nameCounts[n] || 0) + 1;
      }
      return h("div", { style: { display: "flex", flexDirection: "column", gap: 2 } },
        recent.map(({ path, chat }) => {
          const parts = path.split("/");
          const base = parts.pop() || path;
          const label = sidebarLabel(path, nameCounts[base] > 1 && parts.length ? `${parts[parts.length - 1]}/${base}` : base);
          const agent = agentOf(chat.agent);
          const status = workOf(chat)?.state === "working" ? "Active" : ago(now - chat.at);
          const dest = chatTarget(chat) || { version: 1, kind: "plugin", pluginId: PLUGIN_ID };
          const selected = path === selectedPath;
          const icon = agent?.picture
            ? h("img", { src: agent.picture, alt: "", style: { width: 18, height: 18, borderRadius: "32%", objectFit: "cover", flex: "none" } })
            : small("tabler-git-branch");
          const onSelect = () => { setPreferredPath(path); open(dest); };
          if (typeof NavItem === "function") {
            return h(NavItem, {
              key: path,
              label,
              icon,
              trailing: h("span", { style: { fontSize: "0.75rem", color: selected ? "inherit" : "var(--text-metadata)" } }, status),
              selected,
              onClick: onSelect,
            });
          }
          return h("button", {
            key: path,
            type: "button",
            onClick: onSelect,
            "aria-current": selected ? "page" : undefined,
            style: {
              display: "flex", alignItems: "center", gap: 8, width: "100%", height: 32, padding: "0 10px",
              border: 0, borderRadius: 999, font: "inherit", fontSize: "0.875rem", cursor: "pointer", textAlign: "left",
              background: selected ? "var(--affordance-selected)" : "transparent",
              color: selected ? "var(--text-standard)" : "var(--text-subtle)",
            },
          },
            icon,
            h("span", { style: { flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" } }, label),
            h("span", { style: { fontSize: "0.75rem", color: selected ? "inherit" : "var(--text-metadata)", flex: "none" } }, status));
        }));
    }
    sections.registerCard({
      id: "recent",
      title: "Worktrees",
      icon: small("tabler-git-branch"),
      component: SidebarCard,
    });
  } else if (typeof sections?.register === "function") {
    let rowsKey = "";
    let rowsCache = [];
    const snapshot = () => {
      const recent = recentLinks();
      const now = nowSec();
      const key = JSON.stringify(recent.map((r) => [r.path, sidebarLabel(r.path, ""), r.chat.thread || "", ago(now - r.chat.at), workOf(r.chat)?.state, agentOf(r.chat.agent)?.picture]));
      if (key === rowsKey) return rowsCache;
      rowsKey = key;
      rowsCache = recent.map(({ path, chat }) => {
        const agent = agentOf(chat.agent);
        return {
          id: path,
          label: sidebarLabel(path, path.split("/").pop()),
          icon: agent?.picture ? h("img", { src: agent.picture, alt: "", style: { width: 18, height: 18, borderRadius: "32%", objectFit: "cover" } }) : small("tabler-git-branch"),
          status: workOf(chat)?.state === "working" ? "Working" : ago(now - chat.at),
        };
      });
      return rowsCache;
    };
    sections.register({
      version: 1, id: "recent", title: "Worktrees", icon: small("tabler-git-branch"),
      rows: { snapshot, subscribe: (l) => {
        const off = subscribe(l);
        const stop = watchActivity(recentLinks().map((r) => r.chat.channel));
        return () => { off(); stop(); };
      } },
      select: (row) => chatTarget(primaryChat(saved.links[row.id]) || {}) || { version: 1, kind: "plugin", pluginId: PLUGIN_ID },
    });
  }

  ctx.pages.register({
    id: "main",
    title: "Worktrees",
    primary: true,
    layout: "workspace",
    icon: `data:image/svg+xml,${encodeURIComponent(ICONS["tabler-git-branch"])}`,
    component: Page,
  });
}

const STYLE = `
.wtp{height:100%;display:flex;flex-direction:column;min-height:0;container-type:inline-size;color:var(--text-standard);font-size:.875rem;line-height:1.43;letter-spacing:-.005em;outline:none}
.wtp *{box-sizing:border-box}
.wtp h1{margin:0;font-size:1.5rem;font-weight:500;letter-spacing:-.01em}
.wtp .wtp-detail h2,.wtp-review h2,.wtp-onboard h2{margin:0;font-size:1.25rem;font-weight:500;letter-spacing:-.01em;min-width:0}
.wtp h3{margin:0 0 6px;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp p{margin:0}
.wtp-meta{color:var(--text-metadata);font-size:.8125rem}
.wtp-grow{flex:1}
.wtp-i{display:inline-flex;width:1em;height:1em;flex:none}
.wtp-i svg{width:1em;height:1em;display:block}
.wtp-mono svg{fill:currentColor}
.wtp-inline{display:inline-flex;align-items:center;gap:8px}
.wtp-top{display:flex;align-items:center;gap:8px;flex-wrap:wrap;padding:32px 36px 12px 40px}
.wtp-options{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,13rem),1fr));gap:18px 12px;min-width:0}
.wtp-choice{display:grid;min-width:0;gap:4px}
.wtp-choice>*{min-width:0;width:100%}
.wtp-spin{width:10px;height:10px;border-radius:50%;border:1.5px solid var(--text-metadata);border-right-color:transparent;animation:wtp-spin .9s linear infinite}
@keyframes wtp-spin{to{transform:rotate(360deg)}}
.wtp-ib{width:32px;height:32px;border-radius:999px;border:0;background:transparent;color:var(--text-subtle);display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:none}
.wtp-ib:hover:not(:disabled){background:var(--affordance-selected);color:var(--text-standard)}
.wtp-ib-danger:hover:not(:disabled){color:var(--text-danger)}
.wtp-ib:disabled{color:var(--text-unavailable);cursor:default}
.wtp-seg{display:inline-flex;background:var(--surface-inset);border-radius:999px;padding:2px}
.wtp-seg button{border:0;background:none;height:26px;padding:0 10px;border-radius:999px;color:var(--text-subtle);cursor:pointer;font:inherit;font-size:.8125rem}
.wtp-seg button[aria-pressed=true]{background:var(--surface-panel);color:var(--text-standard);font-weight:500;box-shadow:0 0 0 1px var(--border-standard)}
.wtp-search{display:flex;align-items:center;gap:8px;flex:0 1 15rem;min-width:10rem;height:40px;padding:0 8px 0 12px;border-radius:999px;background:var(--surface-inset);border:1px solid var(--border-standard);color:var(--text-metadata);transition:border-color .12s,background .12s}
.wtp-search:focus-within{background:var(--surface-panel);border-color:var(--border-focus,var(--text-standard));color:var(--text-standard)}
.wtp-search-input{flex:1;min-width:0;border:0;background:transparent;color:var(--text-standard);font:inherit;font-size:.8125rem;outline:none;padding:0;height:100%}
.wtp-search-input::placeholder{color:var(--text-metadata)}
.wtp-search-clear{width:22px;height:22px;border-radius:999px;border:0;background:transparent;color:var(--text-metadata);display:inline-grid;place-items:center;cursor:pointer;padding:0;flex:none}
.wtp-search-clear:hover{background:var(--affordance-selected);color:var(--text-standard)}
.wtp-search-key{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;line-height:1;padding:3px 6px;border-radius:6px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-metadata);flex:none;pointer-events:none}
.wtp-search:focus-within .wtp-search-key{opacity:0}
.wtp-body{flex:1;min-height:0;display:flex}
.wtp-list{container:worklist / inline-size;flex:1;min-width:0;overflow:auto;padding:0 28px 48px 40px;outline:none;scrollbar-width:thin}
.wtp-empty{color:var(--text-subtle);padding:48px 16px;display:flex;flex-direction:column;gap:12px;align-items:center}
.wtp-group{display:flex;align-items:center;gap:10px;padding:26px 8px 4px 0;cursor:grab;user-select:none;touch-action:none}
.wtp-group-toggle{display:inline-flex;align-items:center;gap:14px;border:0;background:none;font:inherit;font-weight:500;cursor:pointer;padding:4px 8px 4px 0;border-radius:8px;min-width:0;overflow-wrap:anywhere}
.wtp-group-toggle:hover{background:var(--surface-inset)}
.wtp-root{width:9px;height:9px;border-radius:50%;margin-left:3px;flex:none;background:currentColor}
.wtp-group-toggle[aria-expanded=false] .wtp-root{background:none;border:1.5px solid}
.wtp-drop{box-shadow:inset 0 2px 0 var(--text-categorical-blue)}
.wtp-dragging{opacity:.45}
.wtp-dragging .wtp-group{cursor:grabbing}
.wtp-bucket{display:flex;gap:8px;padding:16px 12px 4px 40px;font-size:.75rem;font-weight:500;color:var(--text-metadata)}
.wtp-bucket span{font-weight:400}
.wtp-more{display:flex;align-items:center;gap:8px;margin-left:28px;border:0;background:none;font:inherit;font-size:.8125rem;color:var(--text-subtle);cursor:pointer;min-height:36px;padding:6px 12px;border-radius:999px}
.wtp-more:hover{background:var(--surface-inset);color:var(--text-standard)}
.wtp-row{display:grid;grid-template-columns:36px minmax(0,1fr) minmax(9rem,28%) 4rem max-content;align-items:center;gap:14px;min-height:4.25rem;padding:10px 4px 10px 8px;border-radius:var(--radius-row,16px);cursor:pointer}
[data-repo]{--twig:color-mix(in srgb,var(--border-prominent) 60%,var(--surface-panel))}
[data-repo] :is(.wtp-row,.wtp-more){position:relative;margin-left:28px}
[data-repo] :is(.wtp-row,.wtp-more)::before{content:"";position:absolute;left:-21px;top:-8px;height:calc(50% + 8px);width:18px;border:solid var(--twig);border-width:0 0 1.5px 1.5px;border-radius:0 0 0 14px;pointer-events:none}
[data-repo] :is(.wtp-row,.wtp-more):not(:last-child)::after{content:"";position:absolute;top:calc(50% - 14px);bottom:0;left:-21px;border-left:1.5px solid var(--twig);pointer-events:none}
.wtp-row:hover,.wtp-row[data-current=true]{background:var(--surface-inset)}
.wtp-name{border:0;background:none;color:inherit;font:inherit;cursor:pointer;padding:0;min-width:0;text-align:left;border-radius:6px;display:flex;flex-direction:column;gap:3px}
.wtp-name b,.wtp-row-ref>span{white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:100%}
.wtp-name b{font-weight:500}
.wtp-row-ref,.wtp-c-time,.wtp-c-size{font-size:.8125rem;color:var(--text-metadata)}
.wtp-row-ref{display:flex;align-items:center;gap:16px;max-width:100%}
.wtp-row-ref .wtp-i{vertical-align:-2px}
.wtp-c-time,.wtp-c-size{text-align:right;font-variant-numeric:tabular-nums}
.wtp-c-status{font-size:.8125rem;color:var(--text-subtle)}
.wtp-row[data-state=attention] .wtp-c-status,.wtp-row[data-state=error] .wtp-c-status{color:var(--text-danger)}
.wtp-row[data-state=working] .wtp-c-status,.wtp-c-status[data-approved]{color:var(--text-success)}
.wtp-row-menu{opacity:0}
.wtp-row:hover .wtp-row-menu,.wtp-row:focus-within .wtp-row-menu{opacity:1}
.wtp-lead,.wtp-source{position:relative;display:grid;place-items:center;color:var(--text-subtle);cursor:pointer;width:36px;height:36px}
.wtp-source{background:var(--surface-inset);border-radius:32%}
.wtp-row:is(:hover,[data-current=true]) :is(.wtp-source,.wtp-av){background:var(--surface-panel)}
.wtp-lead input{position:absolute;opacity:0;cursor:pointer}
.wtp-lead input,.wtp-review-row input{width:17px;height:17px;accent-color:var(--text-standard);flex:none}
.wtp-lead:hover input,.wtp-lead:focus-within input,.wtp-picking input{opacity:1}
.wtp-lead:hover .wtp-source,.wtp-lead:focus-within .wtp-source,.wtp-picking .wtp-source{visibility:hidden}
.wtp-source .wtp-tool,.wtp-source .wtp-tool>*{width:19px;height:19px}
.wtp-tool{display:inline-flex;align-items:center;justify-content:center;width:14px;height:14px;flex:none;color:var(--text-standard)}
.wtp-tool svg,.wtp-tool img{width:14px;height:14px;display:block}
.wtp-tool img{object-fit:cover}
.wtp-tool-ring{border-radius:3.5px;overflow:hidden;box-shadow:0 0 0 .5px rgba(255,255,255,.28)}
.wtp-branch{font-family:var(--font-mono,ui-monospace,monospace);font-size:.75rem;color:var(--text-subtle);overflow:hidden;text-overflow:ellipsis;white-space:nowrap;min-width:0}
.wtp-pr{flex:0 0 18px;display:inline-grid;place-items:center}
.wtp-picked{background:color-mix(in srgb,var(--affordance-selected) 70%,transparent)}
.wtp-selbar{position:sticky;bottom:12px;margin:12px auto 0;width:fit-content;max-width:100%;flex-wrap:wrap;display:flex;align-items:center;gap:6px;padding:6px 6px 6px 16px;border-radius:999px;background:var(--surface-inverse);color:var(--text-inverse);font-size:.8125rem;box-shadow:0 8px 24px rgba(0,0,0,.18);z-index:3}
.wtp-selbar .wtp-ib{color:inherit;width:28px;height:28px}
.wtp-selbar .wtp-ib:hover{background:color-mix(in srgb,currentColor 14%,transparent);color:inherit}
.wtp-selbar .wtp-selbtn{color:inherit}
.wtp-selbar .wtp-selbtn:hover{background:color-mix(in srgb,currentColor 14%,transparent)}
.wtp-selbtn{height:28px;border:0;background:none;border-radius:999px;padding:0 12px;font:inherit;font-size:.8125rem;font-weight:500;color:var(--text-standard);cursor:pointer}
.wtp-selbtn:hover:not(:disabled){background:var(--affordance-selected)}
.wtp-selbtn:disabled{opacity:.45;cursor:default}
.wtp-danger,.wtp-selbar .wtp-danger{color:var(--text-danger)}
.wtp-selbar .wtp-danger{color:color-mix(in srgb,var(--text-danger) 55%,var(--text-inverse))}
.wtp-tight{min-height:28px}
.wtp-av{border-radius:32%;flex:none;display:inline-grid;place-items:center;position:relative;background:var(--surface-inset);color:var(--text-subtle);font-size:.6875rem;font-weight:500}
.wtp-av img{width:100%;height:100%;border-radius:32%;object-fit:cover;display:block}
.wtp-av-live{position:absolute;right:-2px;bottom:-2px;width:8px;height:8px;border-radius:50%;background:var(--status-online,var(--text-success));box-shadow:0 0 0 2px var(--surface-panel)}
.wtp-av:hover::after{content:attr(data-name);position:absolute;bottom:calc(100% + 6px);left:50%;transform:translateX(-50%);background:var(--surface-inverse);color:var(--text-inverse);font-size:.75rem;line-height:1;padding:6px 9px;border-radius:10px;white-space:nowrap;z-index:5;font-weight:400;pointer-events:none}
.wtp-detail{width:clamp(24rem,38%,29rem);flex:none;margin:10px 12px 12px 0;padding:18px 26px 36px;background:var(--surface-inset);border-radius:var(--corner-panel,28px);overflow:auto;scrollbar-width:thin;outline:none;overflow-wrap:anywhere}
.wtp-detail section,.wtp-history{margin-top:22px}
.wtp-dh{display:flex;align-items:center;gap:6px;margin-bottom:8px;color:var(--text-subtle)}
.wtp-dh .wtp-inline{min-width:0}
.wtp .wtp-detail h2,.wtp-review h2,.wtp-onboard h2{white-space:normal;line-height:1.3}
.wtp-detail h3,.wtp-review h3,.wtp-history summary,.wtp-review summary{font-size:.875rem;font-weight:500;color:var(--text-standard)}
.wtp-history summary,.wtp-review summary{cursor:pointer;padding-block:6px}
.wtp-location{margin-top:20px}
.wtp-step{width:100%;position:relative;display:flex;align-items:flex-start;gap:14px;text-align:left;font:inherit;min-width:0;border:0;padding:10px 0;cursor:pointer;border-radius:8px;background:none;color:inherit}
.wtp-step:not(:last-child)::before{content:"";position:absolute;left:14px;top:42px;bottom:-6px;width:1px;background:var(--border-prominent);opacity:.5}
.wtp-step-icon{width:28px;height:28px;border-radius:50%;display:grid;place-items:center;background:var(--surface-panel);flex:none}
.wtp-step:hover .wtp-copy{text-decoration:underline;text-underline-offset:3px}
.wtp-step>.wtp-i{color:var(--text-subtle);margin:6px}
.wtp-source-note{margin-top:3px;display:flex;align-items:center;gap:6px;font-size:.8125rem;color:var(--text-subtle)}
.wtp-copy{flex:1;display:grid;min-width:0;padding-top:3px;text-align:left;overflow-wrap:anywhere}
.wtp-detail .wtp-branch,.wtp-review-copy .wtp-branch,.wtp-handoff-wt .wtp-branch{white-space:normal;overflow-wrap:anywhere}
.wtp-verdict{padding:16px 18px;background:var(--surface-panel);border-radius:16px}
.wtp-verdict p{font-size:.8125rem}
.wtp-verdict dl{margin:12px 0 0;color:var(--text-subtle);font-size:.8125rem}
.wtp-verdict dl>div{display:flex;gap:12px;justify-content:space-between;padding:3px 0}
.wtp-verdict dt{flex:none}
.wtp-verdict dd{margin:0;text-align:right}
.wtp-verdict .wtp-blocker{font-weight:500;color:var(--text-standard)}
.wtp-verdict .wtp-inline{font-weight:500;margin:2px 0 4px}
.wtp-history .wtp-commit{padding:6px 0}
.wtp-detail>.wtp-open .buzz-button[data-variant=subtle]:not(:hover){background:var(--surface-panel)}
.wtp-facts{display:flex;gap:14px;margin-top:10px;color:var(--text-subtle);font-size:.8125rem;flex-wrap:wrap}
.wtp-facts>span{display:inline-flex;gap:6px;align-items:center}
.wtp-open{display:flex;gap:6px;margin-top:16px;align-items:center;flex-wrap:wrap}
.wtp-chat-foot{margin-top:6px;display:flex;flex-wrap:wrap;gap:6px}
.wtp-detail .wtp-btn.wtp-subtle{background:var(--surface-panel);box-shadow:inset 0 0 0 1px var(--border-standard)}
.wtp-files{display:flex;flex-direction:column;gap:2px}
.wtp-file{display:flex;gap:8px;align-items:center;min-width:0}
.wtp-code{flex:0 0 18px;font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;color:var(--text-categorical-purple)}
.wtp-code[data-code="?"],.wtp-code[data-code=A]{color:var(--text-success)}
.wtp-code[data-code=D]{color:var(--text-danger)}
.wtp-commit{display:flex;gap:10px;align-items:baseline;padding:3px 0}
.wtp-commit-subject{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-line{display:flex;align-items:center;gap:8px;min-height:36px}
.wtp-note{margin:10px 0 0;color:var(--text-danger);font-size:.8125rem}
.wtp-form{display:grid;gap:18px;margin-top:4px}
.wtp-form>*,.wtp-form .wtp-grow{min-width:0}
.wtp-cands{max-height:46vh;overflow:auto}
.wtp-cand-head{display:flex;align-items:center;margin-top:12px}
.wtp-link{border:0;background:none;font:inherit;font-size:.75rem;color:var(--text-subtle);cursor:pointer;padding:2px 6px;border-radius:6px}
.wtp-link:hover{color:var(--text-standard);background:var(--affordance-sidebar-hover,var(--surface-inset))}
.wtp-btn{height:32px;border-radius:999px;border:0;padding:0 14px;font:inherit;font-size:.8125rem;font-weight:500;cursor:pointer;background:var(--surface-inset);color:var(--text-standard)}
.wtp-btn.wtp-prominent{background:var(--text-standard);color:var(--surface-panel)}
.wtp-btn.wtp-destructive{background:var(--text-danger);color:#fff}
.wtp-btn:disabled{opacity:.5;cursor:default}
.wtp-scrim{position:fixed;inset:0;background:var(--bg-scrim,#00000060);display:grid;place-items:center;z-index:50}
.wtp-dialog{width:520px;max-width:90vw;background:var(--surface-panel);border-radius:28px;padding:24px;color:var(--text-standard)}
.wtp-actions{display:flex;justify-content:flex-end;gap:8px;margin-top:16px}
.wtp-field{display:flex;flex-direction:column;gap:4px;margin-top:12px}
.wtp-input{height:32px;border-radius:999px;border:1px solid var(--border-standard);background:transparent;color:inherit;font:inherit;font-size:.8125rem;padding:0 12px;width:100%}
.wtp-search-count{font-size:.75rem;color:var(--text-metadata);font-variant-numeric:tabular-nums;flex:none}
.wtp-qmark{font:inherit;font-size:.8125rem;font-weight:500}
.wtp-input-row{display:flex;align-items:center;gap:8px}
.wtp-settings{max-height:68vh;overflow:auto;padding-right:2px}
.wtp-set-head{display:flex;align-items:center;margin-bottom:2px}
.wtp-set-head h3{margin:0}
.wtp-set-divider{height:1px;background:var(--border-standard);margin:14px 0 8px}
.wtp-folder-list{display:flex;flex-direction:column;gap:4px}
.wtp-folder-row{display:flex;align-items:center;gap:10px;padding:6px 6px 6px 10px;border-radius:12px;background:var(--surface-inset);color:var(--text-subtle)}
.wtp-folder-info{flex:1;min-width:0;display:flex;flex-direction:column;line-height:1.25}
.wtp-folder-path{font-family:var(--font-mono,ui-monospace,monospace);font-size:.75rem;color:var(--text-standard);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-discover{margin-top:12px;padding:10px;border-radius:14px;border:1px solid var(--border-standard);display:flex;flex-direction:column;gap:4px;text-align:left}
.wtp-days{width:64px;text-align:center;flex:none}
.wtp-onboard{max-width:480px;margin:48px auto;padding:28px 24px;border-radius:22px;background:var(--surface-inset);display:flex;flex-direction:column;align-items:center;text-align:center;gap:6px}
.wtp-onboard .wtp-folder-row{background:var(--surface-panel)}
.wtp-onboard .wtp-btn.wtp-subtle{background:var(--surface-panel);box-shadow:inset 0 0 0 1px var(--border-standard)}
.wtp-onboard-icon{width:44px;height:44px;border-radius:14px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-standard);display:grid;place-items:center;margin-bottom:4px}
.wtp-onboard h2{flex:none;font-size:1.0625rem}
.wtp-shortcuts{display:flex;flex-direction:column;gap:4px}
.wtp-shortcut-row{display:flex;align-items:center;justify-content:space-between;gap:16px;padding:5px 2px;font-size:.8125rem}
.wtp-kbd{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;padding:3px 7px;border-radius:6px;background:var(--surface-inset);border:1px solid var(--border-standard);color:var(--text-subtle)}
.wtp-toast{position:fixed;bottom:18px;left:50%;transform:translateX(-50%);padding:8px 16px;border-radius:999px;background:var(--surface-inverse);color:var(--text-inverse);font-size:.8125rem;font-weight:500;box-shadow:0 8px 24px rgba(0,0,0,.2);z-index:60;pointer-events:none}
.wtp-sec-head{display:flex;align-items:center;margin-bottom:6px}
.wtp-sec-head h3{margin:0}
.buzz-dialog-body:has(.wtp-handoff)+.buzz-dialog-actions{background:var(--surface-popover)}
.wtp-handoff{display:flex;flex-direction:column;gap:12px;padding-right:2px}
.wtp-handoff-wt{display:flex;flex-direction:column;gap:2px;padding:10px 12px;border-radius:14px;background:var(--surface-inset)}
.wtp-tag{font-size:.6875rem;font-weight:500;padding:1px 7px;border-radius:999px;background:var(--surface-panel);border:1px solid var(--border-standard);color:var(--text-subtle)}
.wtp-ho-step{display:flex;flex-direction:column;gap:4px}
.wtp-ho-step h3{margin:0 0 2px}
.wtp-ho-list{display:flex;flex-direction:column;gap:2px;max-height:132px;overflow:auto;padding:4px;border-radius:14px;background:var(--surface-inset)}
.wtp-ho-item{display:flex;align-items:center;gap:8px;width:100%;border:0;background:transparent;color:var(--text-subtle);font:inherit;font-size:.8125rem;padding:6px 10px;border-radius:10px;cursor:pointer;text-align:left}
.wtp-ho-item:hover{background:var(--affordance-sidebar-hover,var(--surface-panel));color:var(--text-standard)}
.wtp-ho-pref{font-family:var(--font-mono,ui-monospace,monospace);font-size:.6875rem;color:var(--text-metadata);flex:none}
.wtp-ho-name{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-ho-teams{display:flex;flex-wrap:wrap;gap:6px;margin-bottom:6px}
.wtp-ho-team{display:inline-flex;align-items:center;gap:6px;border:1px dashed var(--border-prominent,var(--border-standard));background:var(--surface-panel);color:var(--text-subtle);font:inherit;font-size:.75rem;padding:4px 10px;border-radius:999px;cursor:pointer}
.wtp-ho-team:hover{color:var(--text-standard);background:var(--surface-inset)}
.wtp-ho-agents{display:flex;flex-wrap:wrap;gap:6px;max-height:116px;overflow:auto}
.wtp-ho-agent{display:inline-flex;align-items:center;gap:7px;border:1px solid var(--border-standard);background:var(--surface-inset);color:var(--text-subtle);font:inherit;font-size:.8125rem;padding:4px 10px 4px 5px;border-radius:999px;cursor:pointer;max-width:100%}
.wtp-ho-agent:hover{background:var(--surface-panel);color:var(--text-standard)}
.wtp-ho-on{background:var(--affordance-selected)!important;color:var(--text-standard)!important;font-weight:500;border-color:var(--border-prominent,var(--border-standard))}
.wtp-textarea{width:100%;border-radius:14px;border:1px solid var(--border-standard);background:var(--surface-inset);color:var(--text-standard);font:inherit;font-size:.8125rem;line-height:1.45;padding:10px 12px;resize:vertical;outline:none}
.wtp-textarea:focus{background:var(--surface-panel);border-color:var(--border-focus,var(--text-standard))}
.wtp-review{flex:1;min-height:0;display:flex;flex-direction:column}
.wtp-review-head,.wtp-review-foot{display:flex;align-items:center;gap:10px;padding:16px 24px;flex-wrap:wrap}
.wtp-review-body .wtp-review-foot{padding:18px 0 8px}
.wtp-review-body{flex:1;overflow:auto;width:100%;padding:16px 40px 48px}
.wtp-review-body h2{margin-bottom:8px;outline:none}
.wtp-review-body>h3,.wtp-review-body>.wtp-line,.wtp-review-body details{margin-top:28px}
.wtp-review-body>.wtp-line{justify-content:space-between}
.wtp-review-body>.wtp-line h3{margin:0}
.wtp-review-body>.wtp-line button{margin-right:-16px}
.wtp-review-row{display:flex;align-items:center;gap:16px;padding:6px 12px;margin:0 -12px;color:var(--text-subtle)}
label.wtp-review-row{cursor:pointer}
label.wtp-review-row:hover{background:var(--surface-inset);border-radius:12px}
.wtp-review-copy{display:flex;flex-direction:column;flex:1;min-width:0;gap:4px;overflow-wrap:anywhere;padding-block:8px}
.wtp-review-copy b{font-weight:500;color:var(--text-standard)}
.wtp-meta{color:var(--text-subtle)}
.wtp-row-menu button,.wtp-ib{min-width:28px}
.wtp-row,.wtp-detail,.wtp-review-row{transition:background-color .12s}
@container worklist (width < 44rem){
 .wtp-row{grid-template-columns:36px minmax(0,1fr) auto max-content;gap:3px 10px}
 .wtp-lead,.wtp-row-menu{grid-row:1/3}
 .wtp-row-menu{grid-column:4}
 .wtp-c-status,.wtp-c-time{grid-column:3;text-align:right}
 .wtp-c-status{align-self:end}.wtp-c-time{align-self:start}
}
@container worklist (width < 33rem){
 [data-repo] .wtp-row{margin-left:0}
 [data-repo] .wtp-row::before,[data-repo] .wtp-row::after{display:none}
 .wtp-c-status{grid-row:3;grid-column:2/-1;text-align:left}
 .wtp-c-time{grid-row:1/3;align-self:center}
 .wtp-row-ref{flex-direction:column;gap:0;align-items:start}
}
@container (width < 60rem){
 .wtp-list:has(+.wtp-detail){display:none}
 .wtp-detail{width:calc(100% - 24px);margin:12px}
 .wtp-top{padding:20px 18px 8px}
 .wtp-list{padding:0 16px 32px 20px}
}
@container (width < 44rem){
 .wtp-top{padding:12px;gap:6px}
 .wtp-top h1{font-size:1.1rem}
 .wtp-search{order:5;flex-basis:100%}
 .wtp-review-head{padding-inline:0 16px}
 .wtp-review-body,.wtp-detail{padding:16px}
 .wtp-review-row{flex-wrap:wrap;gap:8px}
}
@container (width < 29rem){
 .wtp-top .wtp-long{display:none}
 .wtp-top>.buzz-button{padding-inline:14px}
 .wtp-applied{order:6}
}
/* Large workspaces. Reserve a place for each project, with branches alongside it. */
.wtp-top h1{overflow:hidden;white-space:nowrap;text-overflow:ellipsis;max-width:40%}
.wtp-total{margin-left:0}
.wtp-top .wtp-return{flex:0 0 100%;text-align:left;padding:0;min-height:28px}
.wtp-top:has(.wtp-return){padding-top:12px}
.wtp-top .wtp-keep{display:flex;align-items:center;gap:5px;min-height:32px;font-size:.8125rem}
.wtp-top .wtp-keep[aria-pressed=true]{background:var(--surface-inset);color:var(--text-standard)}
.wtp-views,.wtp-views>div{display:flex;align-items:center;gap:4px;flex-wrap:wrap}
.wtp-views{margin:0 40px 12px 28px;color:var(--text-subtle);font-size:.875rem;min-height:36px}
.wtp-views>span:first-child{padding-left:12px}
.wtp-views button,.wtp-project-name{min-height:36px;display:inline-flex;align-items:center;gap:7px;background:none;border:0;padding:0 12px;border-radius:999px;color:inherit;cursor:pointer;font:inherit;white-space:nowrap}
.wtp-views button:hover:enabled,.wtp-views button[aria-pressed=true],.wtp-project-name:hover{background:var(--surface-inset);color:var(--text-standard)}
.wtp-views button[aria-pressed=true],.wtp-project-name b{font-weight:500}
.wtp-views button span,.wtp-project-name span,.wtp-overview .wtp-by,.wtp-scope-note{font-size:.8125rem;font-weight:400;color:var(--text-subtle);font-variant-numeric:tabular-nums}
.wtp-scope-note{margin-left:12px;margin-right:2rem}
.wtp-views button:disabled{color:var(--text-unavailable);cursor:default}
.wtp-overview{padding-bottom:12px;padding-top:4px;--twig:var(--border-standard)}
.wtp-lane{display:grid;grid-template-columns:clamp(8.5rem,17%,13rem) minmax(0,1fr);align-items:start;gap:12px}
.wtp-lane+.wtp-lane{margin-top:.875rem}
.wtp-project-name{justify-self:start;max-width:100%;min-height:2.25rem;margin-left:-10px;padding-inline:10px}
.wtp-project-name b,.wtp-by,.wtp-overview .wtp-c-status{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-project-name .wtp-i{width:14px;flex:none}
.wtp-tasks{min-width:0}
.wtp-pager{display:flex;align-items:center;gap:8px;min-height:36px;margin-top:6px;font-size:.8125rem;color:var(--text-subtle);font-variant-numeric:tabular-nums}
.wtp-project .wtp-tasks{margin-left:-6px}
.wtp-project h3{margin:10px 0 3px 6px;color:var(--text-subtle);font-size:.8125rem}
.wtp-project h3:first-child{margin-top:0}
.wtp-lane .wtp-tasks{padding-left:20px}
.wtp-lane .wtp-row{position:relative}
.wtp-lane .wtp-row:before,.wtp-lane .wtp-row:not(:last-child):after{content:"";position:absolute;pointer-events:none;left:-20px;width:16px;top:0;height:50%;border:solid var(--twig);border-width:0 0 1.5px 1.5px;border-radius:0 0 0 10px}
.wtp-lane .wtp-row:first-child:before{border-left:none;border-radius:0}
.wtp-lane .wtp-row:not(:last-child):after{border-width:0 0 0 1.5px;top:50%;border-radius:0}
.wtp-project-name{touch-action:none;user-select:none}
[data-drop=true]{box-shadow:0 -2px var(--border-focus)}
.wtp-task,.wtp-place,.wtp-quick,.wtp-chat,.wtp-pass,.wtp-pr-link,.wtp-modes{display:flex;align-items:center;min-width:0}
.wtp-task{gap:4px}
.wtp-task .wtp-name{flex:1;overflow:hidden}
.wtp-place button,.wtp-pr-link,.wtp-columns button{display:inline-flex;align-items:center;border:0;font:inherit;color:var(--text-subtle);font-size:.8125rem;background:none;gap:4px;border-radius:999px;cursor:pointer;padding:0 4px;min-height:28px;white-space:nowrap;min-width:0}
.wtp-chat span:first-child,.wtp-in,.wtp-applied{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.wtp-place .wtp-pass{color:var(--text-standard);background:var(--surface-inset);box-shadow:inset 0 0 0 1px var(--border-standard);padding:0 10px;font-size:.75rem;font-weight:500}
.wtp-place button:hover,.wtp-pr-link:hover,.wtp-quick button:hover{background:var(--surface-panel);color:var(--text-standard);box-shadow:inset 0 0 0 1px var(--border-prominent)}
.wtp-quick{position:absolute;right:36px;opacity:0;pointer-events:none;z-index:1;border-radius:20px;background:var(--surface-inset)}
.wtp-row:is(:hover,:focus-within) .wtp-quick{opacity:1;pointer-events:auto}
@container worklist (width >= 44rem){.wtp-row:is(:hover,:focus-within):has(.wtp-quick) .wtp-c-time{visibility:hidden}}
.wtp-quick button{width:28px;height:28px}
.wtp-row{position:relative;grid-template-columns:36px minmax(0,1fr) minmax(6rem,18%) minmax(9rem,20%) 4rem 2rem}
.wtp-overview .wtp-row,.wtp-columns{display:grid;grid-template-columns:24px minmax(0,1fr) minmax(6rem,19%) 8.7rem 3.75rem 2rem;gap:8px;min-height:2.25rem;align-items:center;padding:0 2px 0 6px;border-radius:12px}
.wtp-overview .wtp-name{justify-content:center;min-height:2.25rem}
.wtp-overview .wtp-lead,.wtp-overview .wtp-source{width:24px;height:24px}
.wtp-overview .wtp-source .wtp-tool,.wtp-overview .wtp-source .wtp-tool>*{width:15px;height:15px}
.wtp-overview .wtp-row>*{grid-row:1;grid-column:auto;align-self:center}
.wtp-overview .wtp-c-status{text-align:left}
.wtp-views .wtp-modes{gap:14px;font-size:.8125rem;font-variant-numeric:tabular-nums}
.wtp-modes .wtp-seg button{padding:0 9px;min-height:30px}
.wtp-modes .wtp-seg button[aria-pressed=true]{background:var(--surface-panel)}
.wtp-inventory,.wtp-tile[data-large] .wtp-tasks{columns:4 13.25rem;column-gap:1.25rem}
.wtp-tile{break-inside:avoid;display:inline-block;vertical-align:top;width:100%;margin-bottom:.875rem}
.wtp-tile[data-large]{display:block;column-span:all}
.wtp-tile .wtp-project-name{width:100%;padding-inline:0;margin:0;min-height:2rem}
.wtp-disk{margin-left:auto}
.wtp-inventory .wtp-row{display:flex;break-inside:avoid;gap:6px;min-height:1.875rem;padding-inline:0;border-radius:9px;font-size:.8125rem}
.wtp-inventory .wtp-task{display:contents}
.wtp-inventory .wtp-name{min-height:1.875rem}
.wtp-inventory .wtp-name b{font-weight:400}
.wtp-inventory .wtp-lead,.wtp-inventory .wtp-source{width:20px;height:20px}
.wtp-inventory :is(.wtp-c-time,.wtp-c-status){font-size:.75rem}
.wtp-inventory .wtp-c-time{min-width:1.85rem;order:2}
.wtp-inventory .wtp-place .wtp-pass .wtp-i{display:none}
.wtp-inventory .wtp-row .wtp-pass{padding-inline:8px}
.wtp-overview .wtp-row[data-state=ready] .wtp-name{color:var(--text-subtle)}
.wtp-table .wtp-av-live{display:none}
.wtp-context{display:contents}
.wtp-context .wtp-in{grid-area:1/3}
.wtp-context .wtp-c-status{grid-area:1/5;align-self:center}
.wtp-table .wtp-task{display:grid;grid-template-columns:minmax(0,1fr) 4.8rem}
.wtp-inventory .wtp-c-status:empty{display:none}
.wtp-inventory :is(.wtp-place,.wtp-quick,.wtp-row-menu){position:absolute;right:0;pointer-events:none;opacity:0}
.wtp-inventory .wtp-row:is(:hover,:focus-within) :is(.wtp-place,.wtp-row-menu){position:static;opacity:1;pointer-events:auto;max-width:6rem}
.wtp-inventory .wtp-row:is(:hover,:focus-within) :is(.wtp-c-time,.wtp-c-status){display:none}
.wtp-inventory .wtp-row .wtp-quick{display:none}
.wtp-inventory .wtp-row-menu button{height:28px;width:28px}
.wtp-inventory .wtp-pr-link{order:1;min-width:24px;justify-content:center;padding:0}
.wtp-decision{font-size:.75rem;color:var(--text-success)}
.wtp-row[data-state=attention] .wtp-decision{color:var(--text-danger)}
.wtp-decision+.wtp-pr{display:none}
.wtp-row:is(:hover,:focus-within) .wtp-pr-link:not(:hover,:focus-visible) .wtp-decision{display:none}
.wtp-row:is(:hover,:focus-within) .wtp-pr-link:not(:hover,:focus-visible) .wtp-decision+.wtp-pr{display:inline-grid}
.wtp-inventory .wtp-row-menu{order:3}
.wtp-inventory .wtp-more{margin-left:23px;min-height:30px;padding-block:0}
.wtp-table .wtp-row{scroll-margin-top:2.5rem}
.wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) minmax(6rem,14%) minmax(6rem,15%) 8.7rem 4.75rem 4.6rem 2rem}
.wtp-columns{position:sticky;top:0;background:var(--surface-panel);border-radius:0;z-index:2;align-items:center}
.wtp-columns button{justify-self:start;padding:0}
.wtp-columns button:hover,.wtp-columns button:focus-visible{color:var(--text-standard)}
.wtp-sort-name{grid-column:2}
.wtp-sort-project{grid-column:3}
.wtp-columns .wtp-sort-size{grid-column:6;justify-self:end}
.wtp-columns .wtp-sort-modified{grid-column:7;justify-self:end}
.wtp-in{color:var(--text-subtle);font-size:.8125rem}
@container worklist (width < 57rem){
 .wtp-overview .wtp-row{grid-template-columns:24px minmax(0,1fr) 6rem 8.75rem 3.25rem 2rem;gap:5px}
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 6rem 6rem 8.75rem 4rem 4.5rem 2rem;gap:5px}
 .wtp-pr-link>.wtp-pr+span{display:none}
 .wtp-table .wtp-task{grid-template-columns:minmax(0,1fr) 1.5rem}
 .wtp-lane{grid-template-columns:8.75rem minmax(0,1fr);gap:4px}
}
@container worklist (width < 48rem){
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 5rem 6rem 8rem 3.4rem 2rem}
 .wtp-table .wtp-c-size,.wtp-columns .wtp-sort-size{display:none}
 .wtp-columns .wtp-sort-modified{grid-column:6}
}
@container worklist (width < 44rem){
 .wtp-row:not(.wtp-overview *){grid-template-columns:32px minmax(0,1fr) 6rem 2rem;gap:2px 6px}
 .wtp-row:not(.wtp-overview *) :is(.wtp-lead,.wtp-task,.wtp-row-menu){grid-row:1/3}
 .wtp-row:not(.wtp-overview *) .wtp-place{grid-column:3;grid-row:1}
 .wtp-row:not(.wtp-overview *) .wtp-c-status{grid-column:3;grid-row:2;text-align:left}
 .wtp-row:not(.wtp-overview *) .wtp-c-time{display:none}
 .wtp-lane+.wtp-lane{margin-top:.625rem}
 .wtp-lane .wtp-tasks{padding-left:14px}
 .wtp-lane .wtp-row:before,.wtp-lane .wtp-row:not(:last-child):after{left:-14px;width:12px}
 .wtp-overview:not(.wtp-table) .wtp-row{grid-template-columns:24px minmax(0,1fr) 6rem 8.75rem 2rem}
 .wtp-overview:not(.wtp-table) :is(.wtp-lane,.wtp-project) .wtp-c-time{display:none}
 .wtp-quick{display:none}
}
@container worklist (width < 38rem){
 .wtp-overview:not(.wtp-table) .wtp-row{grid-template-columns:24px minmax(0,1fr) 6rem 2rem}
 :is(.wtp-lane,.wtp-project) .wtp-row:has(.wtp-c-status:not(:empty)){grid-template-rows:1.5rem 1.375rem;row-gap:0}
 :is(.wtp-lane,.wtp-project) .wtp-row:has(.wtp-c-status:not(:empty)) .wtp-name{min-height:1.5rem}
 :is(.wtp-lane,.wtp-project) .wtp-row :is(.wtp-place,.wtp-lead,.wtp-row-menu){grid-row:1/-1}
 :is(.wtp-lane,.wtp-project) .wtp-row .wtp-c-status{grid-area:2/2;align-self:start}
 :is(.wtp-lane,.wtp-project) .wtp-c-status:empty{display:none}
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 6rem 3.5rem 2rem;row-gap:0}
 .wtp-table .wtp-row{grid-template-rows:1.5rem 1.375rem}
 .wtp-table .wtp-row>*{grid-row:1/3}
 .wtp-table .wtp-row .wtp-task{grid-column:2}
 .wtp-table .wtp-name{min-height:2.875rem;padding-bottom:1.2rem}
 .wtp-table .wtp-row .wtp-context{display:flex;align-self:start;grid-area:2/2;gap:10px;min-width:0;margin-right:1.75rem;position:relative}
 .wtp-context .wtp-c-status{flex-shrink:0}
 .wtp-columns .wtp-sort-project{display:none}
 .wtp-columns .wtp-sort-modified{grid-column:4}
 .wtp-table .wtp-task:not(:has(.wtp-pr-link)){display:flex}
}
@container worklist (width < 29rem){
 .wtp-lane{grid-template-columns:minmax(0,1fr);gap:0}
 .wtp-project-name{min-height:32px}
 .wtp-table .wtp-c-time,.wtp-columns .wtp-sort-modified{display:none}
 .wtp-table .wtp-row .wtp-context{margin-right:0}
 .wtp-table .wtp-pr-link{align-self:start}
 .wtp-table .wtp-pass .wtp-i{display:none}
 .wtp-table .wtp-row,.wtp-columns{grid-template-columns:24px minmax(0,1fr) 4.75rem 2rem}
}
@container (width < 60rem){.wtp-views{margin:0 20px 10px 8px}.wtp-scope-note{display:none}}
@container (width < 44rem){.wtp-views button{padding:0 8px;gap:4px}.wtp-views{font-size:.8125rem;margin-inline:8px}.wtp-top h1{max-width:70%}}
@media (hover:none){.wtp-row-menu{opacity:1}}
@media (prefers-reduced-motion:reduce){.wtp *{animation:none!important;transition:none!important}}
html[data-keyboard-navigation] .wtp :is(button,input,summary):focus-visible{outline:2px solid var(--border-focus,var(--text-standard));outline-offset:2px}
`;
