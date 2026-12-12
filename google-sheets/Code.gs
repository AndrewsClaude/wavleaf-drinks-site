/**
 * WAVLEAF — Google Sheets enquiry intake (Google Apps Script).
 *
 * Contract: one input field per column. The first row of the sheet holds the
 * column headers; every header matches the `name` attribute of a form field
 * (case-insensitive). Fields without a matching header are ignored, headers
 * without a matching field get an empty cell — so the client can rename or add
 * columns on either side without touching the other.
 *
 * Setup is described in google-sheets/README.md next to this file.
 * Placeholders to fill in: SPREADSHEET_ID, SHEET_NAME and, optionally,
 * SHARED_SECRET. No other configuration, no libraries, no triggers.
 */

// ----------------------------------------------------------------- settings
/** The long ID from the spreadsheet URL: docs.google.com/spreadsheets/d/…/edit */
var SPREADSHEET_ID = ''; // e.g. '1AbCdEfGhIjKlMnOpQrStUvWxYz0123456789abcdef'

/** Name of the tab (sheet) inside the spreadsheet that receives the rows. */
var SHEET_NAME = 'Enquiries';

/**
 * Optional. When non-empty, the form must send the same value in a `secret`
 * field and requests without it are rejected. Leave empty for open access.
 */
var SHARED_SECRET = '';

/** Header of the column that receives the submission time (optional). */
var TIMESTAMP_HEADER = 'Timestamp';

/**
 * Header of the column that receives the page URL the form was sent from
 * (optional). The form sends it as the `page` field.
 */
var PAGE_HEADER = 'Page';

// ------------------------------------------------------------------ endpoint
function doPost(e) {
	return handle(e);
}

/**
 * GET is supported for quick testing from a browser address bar:
 * https://script.google.com/macros/s/…/exec?name=Test&email=test@example.com&message=Hello
 */
function doGet(e) {
	return handle(e);
}

/**
 * @param {GoogleAppsScript.Events.DoPost|GoogleAppsScript.Events.DoGet} e
 * @return {GoogleAppsScript.Content.Output} JSON: {ok:true} or {ok:false,error:"…"}
 */
function handle(e) {
	var params = (e && e.parameter) || {};

	// Honeypot: bots fill this invisible field; people never see it.
	// Reply as if it worked so the bot does not retry, and store nothing.
	if (stringOf(params.company_url)) {
		return respond(true);
	}

	if (SHARED_SECRET && stringOf(params.secret) !== SHARED_SECRET) {
		return respond(false, 'Not authorised.');
	}

	var values = extractValues(params);
	if (!values) {
		return respond(false, 'No matching columns. Check that the sheet has headers in row 1.');
	}

	appendRow(values);
	return respond(true);
}

/**
 * Builds the row in header order. Only values sent in the request are stored;
 * anything the sheet expects but the form does not send becomes ''.
 *
 * @param {Object<string, string>} params Request parameters.
 * @return {?Array<string>} Row values, or null when no headers were found.
 */
function extractValues(params) {
	var sheet = getSheet();
	if (!sheet) {
		return null;
	}

	var headers = sheet.getRange(1, 1, 1, Math.max(sheet.getLastColumn(), 1)).getValues()[0];
	var lookup = {};
	Object.keys(params).forEach(function (name) {
		lookup[normalise(name)] = stringOf(params[name]);
	});

	return headers.map(function (header, index) {
		var key = normalise(header);
		if (key === normalise(TIMESTAMP_HEADER)) {
			return new Date(); // Timestamps use the spreadsheet clock, not the client's.
		}
		if (key === normalise(PAGE_HEADER) && !lookup[key]) {
			return ''; // Only filled when the form provides a page URL.
		}
		return lookup[key] || '';
	});
}

/**
 * Appends the row and lets empty header columns keep working later: the row is
 * padded to the current header width, so adding a column does not break it.
 *
 * @param {Array<string>} values Row values in header order.
 */
function appendRow(values) {
	var sheet = getSheet();
	sheet.appendRow(values);
}

// ------------------------------------------------------------------- helpers
function getSheet() {
	if (!SPREADSHEET_ID) {
		throw new Error('Code.gs: SPREADSHEET_ID is not set.');
	}
	var sheet = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
	if (!sheet) {
		throw new Error('Code.gs: no tab named "' + SHEET_NAME + '" in the spreadsheet.');
	}
	return sheet;
}

/**
 * Header/field comparison key: trimmed and case-insensitive, so "Name",
 * "name" and "  NAME " all match.
 *
 * @param {string} text
 * @return {string}
 */
function normalise(text) {
	return String(text).replace(/^\s+|\s+$/g, '').toLowerCase();
}

/**
 * @param {string|number|boolean} value
 * @return {string}
 */
function stringOf(value) {
	return value === undefined || value === null ? '' : String(value);
}

/**
 * JSON response. Apps Script web apps (deployed for "Anyone") add CORS
 * headers to these automatically, so the landing page can read the answer.
 *
 * @param {boolean} ok
 * @param {string=} error
 * @return {GoogleAppsScript.Content.Output}
 */
function respond(ok, error) {
	var payload = { ok: ok };
	if (error) {
		payload.error = error;
	}
	return ContentService
		.createTextOutput(JSON.stringify(payload))
		.setMimeType(ContentService.MimeType.JSON);
}
