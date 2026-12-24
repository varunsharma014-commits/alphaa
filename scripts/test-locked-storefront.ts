// Locked Shopify storefront detector (lib/locked-storefront.ts; no network, no database). Run: npx tsx scripts/test-locked-storefront.ts
import assert from "node:assert/strict"
import { isShopifyPasswordPage, LOCKED_STORE_NOTE, LOCKED_STORE_FACT, TYPE_UNKNOWN_FACT, typeUnknownTopic } from "../src/lib/locked-storefront"

const PASSWORD_PAGE = `<!doctype html><html lang="en"><head><title>alphaa-test</title><meta name="robots" content="noindex"></head>
<body class="template-password"><main><h1>Opening soon</h1>
<div class="password-form"><h2>Enter store password</h2>
<form method="post" action="/password" id="login_form" accept-charset="UTF-8">
<input type="hidden" name="form_type" value="storefront_password"><input type="hidden" name="utf8" value="✓">
<input type="password" name="password" id="password"><button type="submit">Enter</button></form>
<p>Are you the store owner? <a href="/admin">Log in here</a></p></div></main></body></html>`

// Same page with the theme's own markup: no hidden form_type, only phrases and the form.
const THEME_PASSWORD_PAGE = `<html><body><h1>Opening soon</h1><form action="/password" method="post"><input name="password" type="password"><button>Enter</button></form></body></html>`

const NORMAL_STORE = `<!doctype html><html><head><title>Alphaa Candles | Hand-poured soy candles</title></head><body>
<header><a href="/account/login">Log in</a> <a href="/cart">Cart</a></header><main><h1>Hand-poured soy candles</h1>
<p>Made in small batches in Ottawa. Free shipping over $60.</p><a href="/collections/all">Shop all</a>
<form action="/contact#contact_form" method="post"><input name="email"><textarea name="body"></textarea></form></main></body></html>`

const LOGIN_PAGE = `<!doctype html><html><head><title>Sign in | Acme CRM</title></head><body><h1>Welcome back</h1>
<form action="/login" method="post"><input type="email" name="email"><input type="password" name="password" id="password"><button>Sign in</button></form>
<p>Forgot your password? Opening soon: dark mode.</p></body></html>`

const ARTICLE_ABOUT_PASSWORDS = `<html><body><h1>How to enter your store password</h1><p>Opening soon? Here is how to set a store password in Shopify. Are you the store owner? Go to Online Store, Preferences.</p></body></html>`

assert.equal(isShopifyPasswordPage(PASSWORD_PAGE, "https://alphaa-test.myshopify.com/password"), true, "real password page at /password")
assert.equal(isShopifyPasswordPage(PASSWORD_PAGE, "https://alphaa-test.myshopify.com/"), true, "form_type marker alone is enough")
assert.equal(isShopifyPasswordPage(THEME_PASSWORD_PAGE, "https://shop.example.com/password"), true, "themed page at /password")
assert.equal(isShopifyPasswordPage(THEME_PASSWORD_PAGE, "https://shop.example.com/"), false, "themed page, one phrase, not at /password: not enough")
assert.equal(isShopifyPasswordPage(NORMAL_STORE, "https://alphaa-candles.com/"), false, "normal storefront")
assert.equal(isShopifyPasswordPage(LOGIN_PAGE, "https://acme.com/login"), false, "non-Shopify login form")
assert.equal(isShopifyPasswordPage(LOGIN_PAGE, "https://acme.com/password"), false, "login form at /password with one stray phrase and no password-page form")
assert.equal(isShopifyPasswordPage(ARTICLE_ABOUT_PASSWORDS, "https://help.example.com/password"), false, "article about passwords, no form")
assert.equal(isShopifyPasswordPage("", "https://x.com/password"), false)
assert.equal(isShopifyPasswordPage(null, null), false)

// The owner-facing line: first person, no dashes, no exclamation marks.
for (const s of [LOCKED_STORE_NOTE, LOCKED_STORE_FACT, TYPE_UNKNOWN_FACT, typeUnknownTopic("Winnie Review Test"), typeUnknownTopic(null)]) assert.ok(!/[—–!]/.test(s), s)
assert.match(LOCKED_STORE_NOTE, /^Your store is password protected/)

assert.equal(typeUnknownTopic("Winnie Review Test"), "What to look for before you buy from Winnie Review Test")
assert.ok(typeUnknownTopic("  ").endsWith("a new online shop"))
assert.ok(!/candle|shoe|clothing|jewel/i.test(TYPE_UNKNOWN_FACT + typeUnknownTopic("x")))

console.log("locked storefront: all checks passed")
