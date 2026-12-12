/**
 * WAVLEAF one-page landing — behaviour.
 * Vanilla JavaScript, no dependencies. State lives in the DOM (classes, hidden,
 * aria attributes), so there is only one source of truth per interaction.
 */
(function () {
	'use strict';

	var doc = document;
	var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

	/* Header shadow and current year ------------------------------------- */
	var header = doc.querySelector('.site-header');

	if (header) {
		var syncHeader = function () {
			header.classList.toggle('is-stuck', window.scrollY > 12);
		};
		syncHeader();
		window.addEventListener('scroll', syncHeader, { passive: true });
	}

	var year = doc.querySelector('[data-current-year]');
	if (year) {
		year.textContent = new Date().getFullYear();
	}

	/* Mobile menu --------------------------------------------------------- */
	var toggle = doc.querySelector('.nav-toggle');
	var panel = doc.getElementById('mobile-navigation');

	if (toggle && panel) {
		var setMenu = function (open) {
			toggle.setAttribute('aria-expanded', String(open));
			panel.classList.toggle('is-open', open);
			doc.body.classList.toggle('is-menu-open', open);
		};
		var isOpen = function () {
			return panel.classList.contains('is-open');
		};

		toggle.addEventListener('click', function () {
			setMenu(!isOpen());
		});

		panel.addEventListener('click', function (event) {
			if (event.target.closest('a')) {
				setMenu(false);
			}
		});

		doc.addEventListener('keydown', function (event) {
			if (event.key === 'Escape' && isOpen()) {
				setMenu(false);
				toggle.focus();
			}
		});

		window.addEventListener('resize', function () {
			if (window.innerWidth > 900) {
				setMenu(false);
			}
		});
	}

	/* Scroll reveal ------------------------------------------------------- */
	var revealItems = doc.querySelectorAll('.reveal');

	if (revealItems.length) {
		if (reduceMotion || !('IntersectionObserver' in window)) {
			revealItems.forEach(function (item) {
				item.classList.add('is-visible');
			});
		} else {
			var reveal = new IntersectionObserver(function (entries) {
				entries.forEach(function (entry) {
					if (!entry.isIntersecting) {
						return;
					}
					entry.target.classList.add('is-visible');
					reveal.unobserve(entry.target);
				});
			}, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });

			revealItems.forEach(function (item) {
				reveal.observe(item);
			});
		}
	}

	/* Active nav link — sections are taken from the links themselves ------ */
	var navLinks = doc.querySelectorAll('.site-nav__list a');

	if (navLinks.length && 'IntersectionObserver' in window) {
		var spy = new IntersectionObserver(function (entries) {
			entries.forEach(function (entry) {
				if (!entry.isIntersecting) {
					return;
				}
				navLinks.forEach(function (link) {
					link.classList.toggle('is-active', link.hash === '#' + entry.target.id);
				});
			});
		}, { rootMargin: '-45% 0px -50% 0px' });

		navLinks.forEach(function (link) {
			var section = doc.querySelector(link.hash);
			if (section) {
				spy.observe(section);
			}
		});
	}

	/* Stockist search and filters ---------------------------------------- */
	var finder = doc.getElementById('stockist-finder');

	if (finder) {
		var cards = finder.querySelectorAll('[data-stockist-card]');
		var input = finder.querySelector('[data-stockist-search]');
		var chips = finder.querySelectorAll('[data-stockist-filter]');
		var count = finder.querySelector('[data-stockist-count]');
		var noResults = finder.querySelector('[data-stockist-no-results]');

		if (cards.length && input) {
			var activeType = 'all';

			var filter = function () {
				var term = input.value.toLowerCase().replace(/\s+/g, ' ').trim();
				var shown = 0;

				cards.forEach(function (card) {
					var text = (card.dataset.name + ' ' + card.dataset.city + ' ' + card.dataset.postcode).toLowerCase();
					var match = (activeType === 'all' || card.dataset.type === activeType) && (!term || text.indexOf(term) !== -1);

					card.hidden = !match;
					if (match) {
						shown += 1;
					}
				});

				if (noResults) {
					noResults.hidden = shown > 0;
				}
				if (count) {
					count.textContent = 'Showing ' + shown + (shown === 1 ? ' location' : ' locations');
				}
			};

			input.addEventListener('input', filter);

			chips.forEach(function (chip) {
				chip.addEventListener('click', function () {
					activeType = chip.dataset.stockistFilter;
					chips.forEach(function (other) {
						other.setAttribute('aria-pressed', String(other === chip));
					});
					filter();
				});
			});

			filter();
		}
	}

	/* Enquiry form --------------------------------------------------------
	 * Constraints and error copy live in the HTML (required, minlength,
	 * type=email, data-error). The browser reports validity; this only renders
	 * the result, so there is no second copy of the rules.
	 */
	var form = doc.getElementById('enquiry-form');

	// Forms with data-gsheet-endpoint are owned by gsheet-form.js, which adds
	// the network send on top of the same validation markup.
	if (form && !form.hasAttribute('data-gsheet-endpoint')) {
		var status = form.querySelector('[data-form-status]');
		var fields = Array.prototype.slice.call(form.querySelectorAll('input, textarea'));

		var render = function (field) {
			var message = field.checkValidity() ? '' : field.dataset.error;
			var box = doc.getElementById(field.id + '-error');

			field.setAttribute('aria-invalid', String(Boolean(message)));
			field.closest('.field').classList.toggle('field--error', Boolean(message));

			if (box) {
				box.textContent = message;
				box.hidden = !message;
			}

			return message;
		};

		fields.forEach(function (field) {
			field.addEventListener('input', function () {
				if (field.getAttribute('aria-invalid') === 'true') {
					render(field);
				}
			});
		});

		form.addEventListener('submit', function (event) {
			event.preventDefault();

			var firstInvalid = null;
			fields.forEach(function (field) {
				if (render(field) && !firstInvalid) {
					firstInvalid = field;
				}
			});

			if (status) {
				status.hidden = Boolean(firstInvalid);
			}

			if (firstInvalid) {
				firstInvalid.focus();
			} else if (status) {
				status.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth', block: 'center' });
			}
		});
	}
})();
