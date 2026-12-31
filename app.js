/* Zillion - Cafè & Lounge | Shared Interactive Scripts */

(() => {
  'use strict';

  /* ------------------------------------------------------------------------
     1. Live IST Open / Closed Status (Handles Post-Midnight Closing)
     Mon–Thu: 12:00 PM – 12:30 AM (next morning)
     Fri–Sun: 12:00 PM – 1:30 AM (next morning)
     ------------------------------------------------------------------------ */
  const OPEN_MINUTES = 12 * 60; // 12:00 PM
  const CLOSE_WEEKDAY = 30; // 12:30 AM next morning
  const CLOSE_WEEKEND = 90; // 1:30 AM next morning

  function getIstParts(date = new Date()) {
    const formatter = new Intl.DateTimeFormat('en-US', {
      timeZone: 'Asia/Kolkata',
      weekday: 'short',
      hour: 'numeric',
      minute: 'numeric',
      hour12: false,
    });
    const parts = Object.fromEntries(
      formatter.formatToParts(date).map((part) => [part.type, part.value]),
    );
    const dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    const weekday = dayMap[parts.weekday] ?? 0;
    const hour = Number(parts.hour) === 24 ? 0 : Number(parts.hour);
    const minute = Number(parts.minute);
    return { weekday, hour, minute, totalMinutes: hour * 60 + minute };
  }

  function isWeekendEvening(weekday) {
    // Fri (5), Sat (6), Sun (0) stay open until 1:30 AM
    return weekday === 5 || weekday === 6 || weekday === 0;
  }

  function formatMinutes(totalMinutes) {
    const normalized = ((totalMinutes % 1440) + 1440) % 1440;
    const h24 = Math.floor(normalized / 60);
    const m = normalized % 60;
    const suffix = h24 >= 12 ? 'PM' : 'AM';
    const h12 = h24 % 12 === 0 ? 12 : h24 % 12;
    return `${h12}:${String(m).padStart(2, '0')} ${suffix}`;
  }

  function initLiveStatus() {
    const targets = document.querySelectorAll('[data-live-status]');
    if (!targets.length) return;

    const update = () => {
      const { weekday, totalMinutes } = getIstParts();
      let isOpen = false;
      let message = '';

      if (totalMinutes < 180) {
        // Post-midnight belongs to previous evening's service window
        const prevDay = (weekday + 6) % 7;
        const closeLimit = isWeekendEvening(prevDay) ? CLOSE_WEEKEND : CLOSE_WEEKDAY;
        if (totalMinutes < closeLimit) {
          isOpen = true;
          message = `Open now until ${formatMinutes(closeLimit)} IST`;
        } else {
          message = 'Closed now, opens today at 12:00 PM IST';
        }
      } else if (totalMinutes >= OPEN_MINUTES) {
        const closeLimit = isWeekendEvening(weekday) ? CLOSE_WEEKEND : CLOSE_WEEKDAY;
        isOpen = true;
        message = `Open now until ${formatMinutes(closeLimit)} IST`;
      } else {
        message = 'Closed now, opens today at 12:00 PM IST';
      }

      targets.forEach((el) => {
        const dot = el.querySelector('.status-dot');
        const label = el.querySelector('[data-status-text]');
        if (dot) dot.classList.toggle('status-dot--closed', !isOpen);
        if (label) label.textContent = message;
      });
    };

    update();
    window.setInterval(update, 60_000);
  }

  /* ------------------------------------------------------------------------
     2. Mobile Navigation Drawer (<dialog> + Scroll-Snap Swipe)
     ------------------------------------------------------------------------ */
  function initNavDrawer() {
    const drawer = document.getElementById('nav-drawer');
    const openBtn = document.getElementById('drawer-open');
    if (!drawer || !openBtn) return;

    const scroller = drawer.querySelector('.drawer-scroller');
    const sheet = drawer.querySelector('.drawer-sheet');
    const closeBtn = drawer.querySelector('#drawer-close');
    if (!scroller || !sheet || !closeBtn) return;

    const supportsScrollTimeline = CSS.supports('animation-timeline', 'scroll()');
    if (!supportsScrollTimeline) {
      scroller.addEventListener('scroll', () => {
        const ratio = sheet.offsetWidth
          ? Math.max(0, Math.min(1, scroller.scrollLeft / sheet.offsetWidth))
          : 0;
        drawer.style.setProperty('--drawer-backdrop', String(ratio));
      });
    }

    const closeDrawer = () => {
      scroller.scrollTo({ left: 0, behavior: 'auto' });
      // Ensure dialog closes even if reduced motion or zero-width layout skips observer delta
      window.setTimeout(() => {
        if (drawer.open && scroller.scrollLeft < 2) {
          drawer.close();
          openBtn.setAttribute('aria-expanded', 'false');
        }
      }, 260);
    };

    const openDrawer = async () => {
      if (drawer.open) return;
      drawer.showModal();
      openBtn.setAttribute('aria-expanded', 'true');
      scroller.scrollTo({ left: 0, behavior: 'instant' });
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      scroller.scrollTo({ left: scroller.scrollWidth, behavior: 'auto' });
      closeBtn.focus({ preventScroll: true });
    };

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries.at(-1);
        if (!entry || !drawer.open) return;
        const threshold = Math.max(0.01, 1 / Math.max(1, window.innerWidth));
        if (entry.intersectionRatio < threshold) {
          drawer.close();
          openBtn.setAttribute('aria-expanded', 'false');
        }
      },
      { root: drawer, threshold: [0.01, 1] },
    );
    observer.observe(sheet);

    openBtn.addEventListener('click', openDrawer);
    closeBtn.addEventListener('click', closeDrawer);
    drawer.addEventListener('click', (event) => {
      if (!sheet.contains(event.target)) closeDrawer();
    });
    drawer.addEventListener('cancel', (event) => {
      if (event.cancelable) {
        event.preventDefault();
        closeDrawer();
      }
    });
    sheet.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        if (drawer.open) drawer.close();
      });
    });
  }

  /* ------------------------------------------------------------------------
     3. Accessible Room Explorer Tabs (spaces.html)
     ------------------------------------------------------------------------ */
  function initSpaceTabs() {
    const tablist = document.querySelector('[data-space-tablist]');
    if (!tablist) return;

    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const panels = tabs.map((tab) =>
      document.querySelector(`[role="tabpanel"][aria-labelledby="${tab.id}"]`),
    );

    const activateTab = (nextTab, focusTab = false) => {
      tabs.forEach((tab, index) => {
        const selected = tab === nextTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
        const panel = panels[index];
        if (panel) {
          panel.hidden = !selected;
          if (selected) {
            panel.tabIndex = 0;
          } else {
            panel.removeAttribute('tabindex');
          }
        }
      });
      nextTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusTab) nextTab.focus();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateTab(tab, false));
      tab.addEventListener('keydown', (event) => {
        let targetIndex = null;
        if (event.key === 'ArrowRight') targetIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') targetIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') targetIndex = 0;
        if (event.key === 'End') targetIndex = tabs.length - 1;
        if (targetIndex !== null) {
          event.preventDefault();
          activateTab(tabs[targetIndex], true);
        }
      });
    });

    // Optional deep-link via hash or ?space=slug
    const requested =
      new URLSearchParams(window.location.search).get('space') ||
      window.location.hash.replace('#', '');
    if (requested) {
      const match = tabs.find((tab) => tab.dataset.spaceSlug === requested);
      if (match) activateTab(match, false);
    }
  }

  /* ------------------------------------------------------------------------
     4. Menu Category Tabs & Vegan-Friendly Filter (menu.html)
     ------------------------------------------------------------------------ */
  function initMenuLedger() {
    const tablist = document.querySelector('[data-menu-tablist]');
    const veganToggle = document.querySelector('[data-vegan-toggle]');
    const emptyState = document.querySelector('[data-menu-empty]');
    const resetBtn = document.querySelector('[data-menu-reset]');
    if (!tablist || !veganToggle) return;

    const tabs = Array.from(tablist.querySelectorAll('[role="tab"]'));
    const groups = Array.from(document.querySelectorAll('[data-menu-group]'));
    let activeCategory = 'all';
    let veganOnly = false;

    const applyFilters = () => {
      let visibleDishCount = 0;

      groups.forEach((group) => {
        const groupKey = group.dataset.menuGroup;
        const matchesCategory = activeCategory === 'all' || groupKey === activeCategory;
        const dishes = Array.from(group.querySelectorAll('[data-dish]'));
        let groupVisibleCount = 0;

        dishes.forEach((dish) => {
          const isVegan = dish.dataset.vegan === 'true';
          const show = matchesCategory && (!veganOnly || isVegan);
          dish.hidden = !show;
          if (show) groupVisibleCount += 1;
        });

        group.hidden = groupVisibleCount === 0;
        visibleDishCount += groupVisibleCount;
      });

      if (emptyState) {
        emptyState.hidden = visibleDishCount > 0;
      }
    };

    const activateCategory = (nextTab, focusTab = false) => {
      activeCategory = nextTab.dataset.category || 'all';
      tabs.forEach((tab) => {
        const selected = tab === nextTab;
        tab.setAttribute('aria-selected', String(selected));
        tab.tabIndex = selected ? 0 : -1;
      });
      nextTab.scrollIntoView({ block: 'nearest', inline: 'nearest' });
      if (focusTab) nextTab.focus();
      applyFilters();
    };

    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => activateCategory(tab, false));
      tab.addEventListener('keydown', (event) => {
        let targetIndex = null;
        if (event.key === 'ArrowRight') targetIndex = (index + 1) % tabs.length;
        if (event.key === 'ArrowLeft') targetIndex = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') targetIndex = 0;
        if (event.key === 'End') targetIndex = tabs.length - 1;
        if (targetIndex !== null) {
          event.preventDefault();
          activateCategory(tabs[targetIndex], true);
        }
      });
    });

    veganToggle.addEventListener('click', () => {
      veganOnly = !veganOnly;
      veganToggle.setAttribute('aria-pressed', String(veganOnly));
      applyFilters();
    });

    if (resetBtn) {
      resetBtn.addEventListener('click', () => {
        veganOnly = false;
        veganToggle.setAttribute('aria-pressed', 'false');
        activateCategory(tabs[0], false);
      });
    }

    applyFilters();
  }

  /* ------------------------------------------------------------------------
     5. WhatsApp Booking Slip (reserve.html)
     ------------------------------------------------------------------------ */
  const SPACE_LABELS = {
    'live-sushi-bar': 'Live Sushi Bar',
    'floral-dining-room': 'Floral Dining Room',
    'ps5-games-room': 'PS5 & Board-Game Room',
    'private-group-room': 'Private Group Room (8–10 guests)',
    'shisha-lounge': 'Shisha Lounge',
    'no-preference': 'Best available table',
  };

  function getIstTodayIso() {
    const parts = new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Kolkata',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).formatToParts(new Date());
    const map = Object.fromEntries(parts.map((p) => [p.type, p.value]));
    return `${map.year}-${map.month}-${map.day}`;
  }

  function validateTimeForDate(dateValue, timeValue) {
    if (!dateValue || !timeValue) return { ok: true, message: '' };
    const [year, month, day] = dateValue.split('-').map(Number);
    const chosenDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    const weekday = chosenDate.getUTCDay();
    const isWeekend = isWeekendEvening(weekday);
    const [hour, minute] = timeValue.split(':').map(Number);
    const mins = hour * 60 + minute;

    const dayLabel = isWeekend ? 'Fri–Sun' : 'Mon–Thu';
    const closeLimit = isWeekend ? CLOSE_WEEKEND : CLOSE_WEEKDAY;
    const closeLabel = isWeekend ? '1:30 AM' : '12:30 AM';

    const withinWindow = mins >= OPEN_MINUTES || mins <= closeLimit;
    if (!withinWindow) {
      return {
        ok: false,
        message: `${dayLabel} service runs from 12:00 PM to ${closeLabel} IST. Pick a time inside that window before sending on WhatsApp.`,
      };
    }
    return { ok: true, message: '' };
  }

  function formatDisplayDate(isoDate) {
    if (!isoDate) return 'To be confirmed';
    const [year, month, day] = isoDate.split('-').map(Number);
    const date = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
    return new Intl.DateTimeFormat('en-IN', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
      timeZone: 'UTC',
    }).format(date);
  }

  function formatDisplayTime(timeValue) {
    if (!timeValue) return 'To be confirmed';
    const [hour, minute] = timeValue.split(':').map(Number);
    return formatMinutes(hour * 60 + minute);
  }

  function initBookingSlip() {
    const form = document.getElementById('booking-form');
    if (!form) return;

    const nameInput = document.getElementById('guest-name');
    const guestsInput = document.getElementById('guest-count');
    const dateInput = document.getElementById('booking-date');
    const timeInput = document.getElementById('booking-time');
    const spaceSelect = document.getElementById('booking-space');
    const hoursFeedback = document.getElementById('hours-feedback');
    const previewEl = document.getElementById('booking-preview');
    const copyBtn = document.getElementById('copy-booking');
    const copyStatus = document.getElementById('copy-status');

    // Default date to today in IST
    const todayIso = getIstTodayIso();
    dateInput.min = todayIso;
    if (!dateInput.value) dateInput.value = todayIso;

    // Pre-select room from ?space= query param
    const spaceParam = new URLSearchParams(window.location.search).get('space');
    if (spaceParam && SPACE_LABELS[spaceParam]) {
      spaceSelect.value = spaceParam;
    }

    const buildMessage = () => {
      const name = nameInput.value.trim() || '[Your name]';
      const guests = guestsInput.value.trim() || '[Number]';
      const dateStr = formatDisplayDate(dateInput.value);
      const timeStr = `${formatDisplayTime(timeInput.value)} IST`;
      const spaceLabel = SPACE_LABELS[spaceSelect.value] || 'Best available table';
      return [
        'Hello Zillion - Cafè & Lounge,',
        `I would like to book a table at AD 76, Salt Lake Sector 1.`,
        `Name: ${name}`,
        `Guests: ${guests}`,
        `Date: ${dateStr}`,
        `Time: ${timeStr}`,
        `Preferred space: ${spaceLabel}`,
      ].join('\n');
    };

    const syncAriaError = (input, isInvalid) => {
      input.setAttribute('aria-invalid', String(isInvalid));
      input.classList.toggle('is-invalid', isInvalid);
      const errorId = input.dataset.error;
      const errorEl = errorId ? document.getElementById(errorId) : null;
      if (errorEl) errorEl.classList.toggle('is-visible', isInvalid);
    };

    const updateHoursCheck = (announce = false) => {
      const result = validateTimeForDate(dateInput.value, timeInput.value);
      if (!result.ok) {
        hoursFeedback.textContent = result.message;
        hoursFeedback.classList.add('is-visible');
        timeInput.setAttribute('aria-invalid', 'true');
        timeInput.classList.add('is-invalid');
        if (announce) hoursFeedback.setAttribute('role', 'alert');
      } else {
        hoursFeedback.textContent = '';
        hoursFeedback.classList.remove('is-visible');
        hoursFeedback.removeAttribute('role');
        if (timeInput.value) {
          timeInput.setAttribute('aria-invalid', 'false');
          timeInput.classList.remove('is-invalid');
        }
      }
      return result.ok;
    };

    const updatePreview = () => {
      previewEl.textContent = buildMessage();
    };

    [nameInput, guestsInput, dateInput, timeInput, spaceSelect].forEach((field) => {
      if (!field.hasAttribute('aria-invalid')) {
        field.setAttribute('aria-invalid', 'false');
      }
      field.addEventListener('input', () => {
        if (field.dataset.error && field.value.trim()) {
          syncAriaError(field, false);
        }
        if (field === dateInput || field === timeInput) {
          updateHoursCheck(false);
        }
        updatePreview();
      });
      field.addEventListener('change', () => {
        if (field === dateInput || field === timeInput) {
          updateHoursCheck(true);
        }
        updatePreview();
      });
      field.addEventListener('blur', () => {
        if (field.required && !field.value.trim()) {
          syncAriaError(field, true);
        }
      });
    });

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      let firstInvalid = null;

      [nameInput, guestsInput, dateInput, timeInput].forEach((field) => {
        const empty = !field.value.trim();
        const outOfRange =
          field === guestsInput && (Number(field.value) < 1 || Number(field.value) > 25);
        const invalid = empty || outOfRange;
        syncAriaError(field, invalid);
        if (invalid && !firstInvalid) firstInvalid = field;
      });

      const hoursOk = updateHoursCheck(true);
      if (!hoursOk && !firstInvalid) firstInvalid = timeInput;

      if (firstInvalid) {
        firstInvalid.focus();
        return;
      }

      const message = buildMessage();
      updatePreview();
      const url = `https://wa.me/91905199045?text=${encodeURIComponent(message)}`;
      window.open(url, '_blank', 'noopener,noreferrer');
    });

    copyBtn.addEventListener('click', async () => {
      const message = buildMessage();
      try {
        await navigator.clipboard.writeText(message);
        copyStatus.textContent = 'Booking message copied';
      } catch {
        // Clipboard fallback for non-HTTPS local preview contexts
        const textarea = document.createElement('textarea');
        textarea.value = message;
        textarea.setAttribute('readonly', '');
        textarea.style.position = 'fixed';
        textarea.style.left = '-9999px';
        document.body.append(textarea);
        textarea.select();
        document.execCommand('copy');
        textarea.remove();
        copyStatus.textContent = 'Booking message copied';
      }
      window.setTimeout(() => {
        copyStatus.textContent = '';
      }, 4000);
    });

    updatePreview();
    updateHoursCheck(false);
  }

  /* ------------------------------------------------------------------------
     Boot
     ------------------------------------------------------------------------ */
  document.addEventListener('DOMContentLoaded', () => {
    initLiveStatus();
    initNavDrawer();
    initSpaceTabs();
    initMenuLedger();
    initBookingSlip();
  });
})();
