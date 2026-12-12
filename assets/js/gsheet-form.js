/**
 * WAVLEAF — enquiry form → Google Sheets (Apps Script) sender.
 *
 * A drop-in, dependency-free handler. It activates only on forms that carry a
 * non-empty `data-gsheet-endpoint` attribute, so the same file can ship with
 * the landing page without changing the preview behaviour:
 *
 *   <form data-gsheet-endpoint="https://script.google.com/macros/s/…/exec"
 *         data-gsheet-secret="">
 *
 * Contract: the `name` attribute of every field equals a column header in the
 * sheet (case-insensitive). Extra fields are ignored by the script, headers
 * without a field stay empty. See google-sheets/README.md.
 *
 * Validation, error copy and status markup follow the landing page pattern
 * (app.js): constraints live in the HTML (required, minlength, type=email,
 * data-error), this file only renders the result.
 */
(function () {
	'use strict';

	var doc = document;
	var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	var forms = doc.querySelectorAll('form[data-gsheet-endpoint]');

	forms.forEach(function (form) {
		// The placeholder left in the HTML counts as "not connected yet".
		var endpoint = form.dataset.gsheetEndpoint;
		if (!endpoint || endpoint.indexOf('PASTE-') === 0) {
			bindNotConnected(form);
			return;
		}

		bindSender(form, endpoint);
	});

	/* Shared rendering ---------------------------------------------------- */

	function fieldsOf(form) {
		return Array.prototype.slice
			.call(form.querySelectorAll('input, textarea'))
			.filter(function (field) {
				// Hidden fields never validate: the honeypot stays out of the loop.
				return field.type !== 'hidden' && !field.closest('.hp-field');
			});
	}

	function render(field) {
		var message = field.checkValidity() ? '' : field.dataset.error;
		var box = doc.getElementById(field.id + '-error');

		field.setAttribute('aria-invalid', String(Boolean(message)));
		var wrap = field.closest('.field');
		if (wrap) {
			wrap.classList.toggle('field--error', Boolean(message));
		}

		if (box) {
			box.textContent = message;
			box.hidden = !message;
		}

		return message;
	}

	function showStatus(form, kind, text) {
		var status = form.querySelector('[data-form-status]');
		if (!status) {
			return;
		}
		status.classList.toggle('notice--success', kind === 'success');
		status.classList.toggle('notice--error', kind === 'error');
		status.textContent = text;
		status.hidden = false;
		status.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
	}

	function bindLiveErrors(form) {
		fieldsOf(form).forEach(function (field) {
			field.addEventListener('input', function () {
				if (field.getAttribute('aria-invalid') === 'true') {
					render(field);
				}
			});
		});
	}

	/* Bots only: honeypot field filled → pretend success, send nothing. */
	function isSpam(form) {
		var honeypot = form.querySelector('.hp-field input[type="text"]');
		return Boolean(honeypot && honeypot.value);
	}

	/* Not connected yet ---------------------------------------------------- */

	function bindNotConnected(form) {
		bindLiveErrors(form);

		form.addEventListener('submit', function (event) {
			event.preventDefault();

			var firstInvalid = null;
			fieldsOf(form).forEach(function (field) {
				if (render(field) && !firstInvalid) {
					firstInvalid = field;
				}
			});

			if (firstInvalid) {
				firstInvalid.focus();
				return;
			}

			showStatus(
				form,
				'error',
				'Thank you — your details are complete.'
			);
		});
	}

	/* Connected: validate, send, report ------------------------------------ */

	function bindSender(form, endpoint) {
		bindLiveErrors(form);
		var submitButton = form.querySelector('[type="submit"]');
		var submitLabel = submitButton ? submitButton.textContent : '';

		form.addEventListener('submit', function (event) {
			event.preventDefault();

			var firstInvalid = null;
			fieldsOf(form).forEach(function (field) {
				if (render(field) && !firstInvalid) {
					firstInvalid = field;
				}
			});

			if (firstInvalid) {
				firstInvalid.focus();
				var status = form.querySelector('[data-form-status]');
				if (status) {
					status.hidden = true;
				}
				return;
			}

			if (isSpam(form)) {
				showStatus(form, 'success', 'Thank you — your message has been received.');
				return;
			}

			send(form, endpoint, submitButton, submitLabel);
		});
	}

	function send(form, endpoint, submitButton, submitLabel) {
		// Extra context for optional sheet columns: which page sent the form.
		// The sheet only stores it when a matching column header exists.
		if (!form.querySelector('input[name="page"]')) {
			var page = doc.createElement('input');
			page.type = 'hidden';
			page.name = 'page';
			page.value = window.location.href;
			form.appendChild(page);
		}

		if (form.dataset.gsheetSecret) {
			if (!form.querySelector('input[name="secret"]')) {
				var secret = doc.createElement('input');
				secret.type = 'hidden';
				secret.name = 'secret';
				secret.value = form.dataset.gsheetSecret;
				form.appendChild(secret);
			}
		}

		if (submitButton) {
			submitButton.disabled = true;
			submitButton.setAttribute('aria-busy', 'true');
		}

		// FormData posts as multipart/form-data — a CORS-safelisted content
		// type, so there is no preflight and Apps Script accepts it as-is.
		fetch(endpoint, { method: 'POST', body: new URLSearchParams(new FormData(form)) })
			.then(function (response) {
				// The response body may be unreadable on some deployments;
				// a successful network call is accepted as delivery.
				return response.json().catch(function () { return { ok: true }; });
			})
			.then(function (result) {
				if (result && result.ok === false) {
					throw new Error(result.error || 'The sheet rejected the submission.');
				}
				form.reset();
				// Leave buttons with an icon intact; textContent would drop the svg.
				if (submitButton && !submitButton.querySelector('svg')) {
					submitButton.textContent = 'Sent';
				}
				showStatus(form, 'success', 'Thank you — your message has been received. We will get back to you shortly.');
			})
			.catch(function () {
				if (submitButton) {
					submitButton.disabled = false;
					submitButton.removeAttribute('aria-busy');
				}
				showStatus(
					form,
					'error',
					'Something went wrong and your message was not stored. Please try again in a moment.'
				);
			})
			.finally(function () {
				if (submitButton) {
					submitButton.setAttribute('aria-busy', 'false');
				}
			});
	}
})();
