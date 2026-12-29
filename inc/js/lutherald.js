/*
 * Fills in the placeholders that the shortcodes and widgets print.
 * Needs church-year.js and the LutheraldConfig object set by PHP.
 */
(function () {
    'use strict';

    var config = window.LutheraldConfig;
    var CY = window.LutheraldChurchYear;
    var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July',
        'August', 'September', 'October', 'November', 'December'];
    var DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    var BIBLE_ICON = '<span class="bible-icon"><svg aria-hidden="true" viewBox="0 0 448 512" xmlns="http://www.w3.org/2000/svg"><path d="M448 358.4V25.6c0-16-9.6-25.6-25.6-25.6H96C41.6 0 0 41.6 0 96v320c0 54.4 41.6 96 96 96h326.4c12.8 0 25.6-9.6 25.6-25.6v-16c0-6.4-3.2-12.8-9.6-19.2-3.2-16-3.2-60.8 0-73.6 6.4-3.2 9.6-9.6 9.6-19.2zM144 144c0-8.84 7.16-16 16-16h48V80c0-8.84 7.16-16 16-16h32c8.84 0 16 7.16 16 16v48h48c8.84 0 16 7.16 16 16v32c0 8.84-7.16 16-16 16h-48v112c0 8.84-7.16 16-16 16h-32c-8.84 0-16-7.16-16-16V192h-48c-8.84 0-16-7.16-16-16v-32zm236.8 304H96c-19.2 0-32-12.8-32-32s16-32 32-32h284.8v64z"></path></svg></span>';

    var calendar;
    var hymnals;
    var showFeast = false; // Shared by every block on the page.
    var verses = {};

    /* ---------- DOM helpers ---------- */

    // Text children are always inserted as text, never as HTML.
    function el(tag, attributes, children) {
        var node = document.createElement(tag);
        Object.keys(attributes || {}).forEach(function (name) {
            node.setAttribute(name, attributes[name]);
        });
        [].concat(children === undefined || children === null ? [] : children).forEach(function (child) {
            node.append(child);
        });
        return node;
    }

    // Only for our own data files (introit, collect, gradual) and the sanitised verse endpoint.
    function html(tag, attributes, markup) {
        var node = el(tag, attributes);
        node.innerHTML = markup;
        return node;
    }

    /* ---------- Dates and links ---------- */

    function today() {
        var now = new Date();
        return CY.makeDate(now.getFullYear(), now.getMonth() + 1, now.getDate());
    }

    // ?date=YYYY-MM-DD or YYYY-MM. Returns null when absent, false when invalid.
    function requestedDate() {
        var value = new URLSearchParams(window.location.search).get('date');
        if (value === null) {
            return null;
        }
        var match = /^(\d{4})-(\d{1,2})(?:-(\d{1,2}))?$/.exec(value);
        if (!match) {
            return false;
        }
        var year = +match[1], month = +match[2], day = +(match[3] || 1);
        var date = CY.makeDate(year, month, day);
        var valid = year >= 1900 && year <= 2200 && date.getUTCMonth() === month - 1 && date.getUTCDate() === day;
        return valid ? date : false;
    }

    function selectedDate() {
        return requestedDate() || today();
    }

    function link(base, date) {
        var url = new URL(base || window.location.href, window.location.href);
        if (url.protocol !== 'http:' && url.protocol !== 'https:') {
            return '#';
        }
        url.searchParams.set('date', date);
        return url.href;
    }

    function pad(number) {
        return (number < 10 ? '0' : '') + number;
    }

    function shortDate(date) {
        return MONTHS[date.getUTCMonth()].slice(0, 3) + ' ' + pad(date.getUTCDate()) + ' ' + date.getUTCFullYear();
    }

    /* ---------- Navigation without reloading ---------- */

    // Blocks that show the selected day, and so change with it.
    var DAY_BLOCKS = ['readings', 'introit', 'lection', 'collect', 'summary', 'upcoming', 'calendar'];

    // A control that looks like a link but only runs script.
    function control(label, key, action) {
        var anchor = el('a', { href: '#', role: 'button', 'data-nav': key }, label);
        anchor.addEventListener('click', function (event) {
            event.preventDefault();
            var block = anchor.closest('[data-lutherald]');
            action(block);
            // Redrawing replaced the control, so give the keyboard its place back.
            var replacement = block && block.querySelector('[data-nav="' + key + '"]');
            if (replacement) {
                replacement.focus({ preventScroll: true });
            }
        });
        return anchor;
    }

    function showDate() {
        showFeast = false;
        document.querySelectorAll('[data-lutherald]').forEach(function (block) {
            if (block.lutherald) {
                delete block.lutherald.month;
            }
        });
        renderAll(DAY_BLOCKS);
    }

    function goTo(url) {
        window.history.pushState(null, '', url);
        showDate();
    }

    // True when the link is this page with another date, and something here can show it.
    function staysOnPage(url) {
        function page(address) {
            var params = new URLSearchParams(address.search);
            params.delete('date');
            params.sort();
            return address.origin + address.pathname.replace(/\/$/, '') + '?' + params;
        }
        return page(url) === page(window.location) &&
            !!document.querySelector('[data-lutherald="readings"], [data-lutherald="introit"], [data-lutherald="lection"], [data-lutherald="collect"]');
    }

    // A link to a day: handled here when possible, otherwise it opens the readings page.
    function dayLink(base, date, attributes, children) {
        var anchor = el('a', Object.assign({ href: link(base, date) }, attributes), children);
        anchor.addEventListener('click', function (event) {
            var modified = event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey;
            var url = new URL(anchor.href);
            if (!modified && staysOnPage(url)) {
                event.preventDefault();
                goTo(url.href);
            }
        });
        return anchor;
    }

    /* ---------- Bible text ---------- */

    function fetchVerse(reference) {
        if (!verses[reference]) {
            var url = new URL(config.verseUrl, window.location.href);
            url.searchParams.set('lookup', reference);
            verses[reference] = fetch(url).then(function (response) {
                if (!response.ok) {
                    throw new Error('Verse request failed: ' + response.status);
                }
                return response.json();
            }).then(function (body) {
                return body.html;
            }).catch(function (error) {
                delete verses[reference];
                throw error;
            });
        }
        return verses[reference];
    }

    function loadVerse(target, reference) {
        target.textContent = 'Loading verse...';
        fetchVerse(reference).then(function (markup) {
            target.innerHTML = markup;
        }).catch(function () {
            var url = 'https://www.biblegateway.com/passage/?version=NKJV&search=' + encodeURIComponent(reference);
            target.replaceChildren('This reading could not be loaded. ',
                el('a', { href: url, target: '_blank', rel: 'noopener nofollow' }, 'Read it on BibleGateway'));
        });
    }

    /* ---------- Shared pieces of a day ---------- */

    // The day as shown: the ordinary day, or with the feast's propers laid over it.
    function dayView(date) {
        var day = calendar.dayInfo(date);
        var feast = calendar.festival(date);
        var view = Object.assign({}, day, { feast: feast, day: day });
        if (showFeast && feast) {
            var readings = feast.readings;
            view.display = feast.display;
            view.color = feast.color;
            view.readings = [readings.epistle, readings.gospel];
            view.collect = feast.collect;
            view.gradual = feast.gradual;
            view.hymn = feast.hymn;
            if (feast.introit) {
                view.introit = feast.introit;
                delete view.psalm;
                delete view.daily_psalter;
            }
        }
        return view;
    }

    function feastButton(view) {
        if (!view.feast) {
            return '';
        }
        var other = showFeast ? view.day.display : view.feast.display;
        var button = el('a', { href: '#', 'class': 'festival-loader' }, 'Load readings for ' + other);
        button.addEventListener('click', function (event) {
            event.preventDefault();
            showFeast = !showFeast;
            renderAll(['readings', 'introit', 'lection', 'collect']);
        });
        return el('p', {}, button);
    }

    function reading(id, tag, label, reference) {
        if (!reference) {
            return '';
        }
        var text = el('div', { 'class': 'verse-text' });
        loadVerse(text, reference);
        return el('div', { id: id }, [el(tag, {}, label + ': ' + reference), text]);
    }

    function gradual(view, tag) {
        return el('div', { id: 'gradual' }, view.gradual ?
            [el(tag, {}, 'Gradual'), html('div', {}, view.gradual)] : []);
    }

    function psalmName(psalm) {
        return typeof psalm === 'number' ? 'Psalm ' + psalm : psalm;
    }

    // Psalm buttons for Matins and Vespers. Returns [] when there are none.
    function psalter(view, tag, title) {
        var weekly = view.psalm || {};
        var daily = view.daily_psalter || {};
        if (!view.psalm && !view.daily_psalter) {
            return [];
        }
        var heading = el(tag, { id: 'psalter-title' }, title);
        var display = el('div', { id: 'psalm-display' }, el('p', {}, 'Select a Psalm.'));

        function button(psalm) {
            var name = psalmName(psalm);
            var anchor = el('a', { href: '#' }, name);
            anchor.addEventListener('click', function (event) {
                event.preventDefault();
                var text = el('div', { 'class': 'verse-text' });
                heading.textContent = name;
                display.replaceChildren(text);
                loadVerse(text, name);
            });
            return anchor;
        }

        function office(label, appointed, ofTheDay) {
            var line = el('p', {}, el('strong', {}, label + ': '));
            if (appointed) {
                var emphasis = el('em');
                [].concat(appointed).forEach(function (psalm) {
                    emphasis.append(button(psalm), ' ');
                });
                line.append(el('b', {}, emphasis));
            }
            (ofTheDay || []).forEach(function (psalm) {
                line.append(button(psalm), ' ');
            });
            return line;
        }

        var selection = el('div', { id: 'psalter-selection' }, [
            office('Matins', weekly.matins, daily.morning),
            office('Vespers', weekly.vespers, daily.evening)
        ]);
        return [heading, selection, display];
    }

    function hymnLink(hymn) {
        var hymnal = hymn && hymnals[hymn.hymnal];
        if (!hymnal || hymn.index === undefined) {
            return null;
        }
        var url = 'https://hymnary.org/hymn/' + encodeURIComponent(hymnal.hymnary_code) + '/' + encodeURIComponent(hymn.index);
        return el('a', { href: url, target: '_blank', rel: 'noopener' }, hymnal.display + ' #' + hymn.index);
    }

    /* ---------- Devotions ---------- */

    function devotionNodes(post) {
        var parser = new DOMParser();
        var content = post.content.rendered;
        var header = parser.parseFromString(content, 'text/html').querySelector('strong');
        var nodes = header ? [el('i', {}, header.textContent)] : [];
        var body = content.split('<strong>Devotion</strong>')[1];
        if (body === undefined) {
            return null;
        }
        var doc = parser.parseFromString(body, 'text/html');
        var paragraphs = doc.querySelectorAll('div._1mf span');
        if (!paragraphs.length) {
            paragraphs = doc.body.children;
        }
        Array.prototype.forEach.call(paragraphs, function (paragraph) {
            var text = paragraph.textContent.trim();
            if (text.length > 6 && text.indexOf('Scripture taken from the New King James') === -1) {
                nodes.push(el('p', {}, text));
            }
        });
        if (/^https?:\/\//.test(post.link)) {
            nodes.push(el('a', { href: post.link, target: '_blank', rel: 'noopener' }, 'Read more'));
        }
        return nodes;
    }

    function devotions(date) {
        var box = el('div', { 'class': 'lutherald-devotions' },
            'The Devotion readings for today are not out yet. Check back later.');
        var day = CY.iso(date);
        fetch('https://eldona.org/wp-json/wp/v2/posts?before=' + day + 'T23:59:00')
            .then(function (response) {
                return response.json();
            })
            .then(function (posts) {
                var post = posts.filter(function (entry) {
                    return entry.date.split('T')[0] === day;
                })[0];
                var nodes = post && devotionNodes(post);
                if (nodes) {
                    box.replaceChildren.apply(box, nodes);
                }
            })
            .catch(function (error) {
                console.warn('Lutheran Herald: devotions unavailable', error);
            });
        return box;
    }

    /* ---------- One renderer per shortcode or widget ---------- */

    var renderers = {
        // Readings widget.
        readings: function (options) {
            var date = selectedDate();
            var view = dayView(date);
            var tag = options.readingsTag;
            var out = el('div', { 'class': 'tlh-lectionary' });

            function pagination() {
                var previous = CY.addDays(date, -1), next = CY.addDays(date, 1);
                function step(label, key, target) {
                    return control(label, key, function () {
                        goTo(link('', CY.iso(target)));
                    });
                }
                return el('div', { 'class': 'pagination' }, [
                    el('div', { 'class': 'nav-previous' }, step('\u2190' + shortDate(previous), 'previous', previous)),
                    el('div', { 'class': 'current' }, shortDate(date)),
                    el('div', { 'class': 'nav-next' }, step(shortDate(next) + '\u2192', 'next', next))
                ]);
            }

            if (requestedDate() === false) {
                out.append(el('p', {}, "Invalid date. Showing today's readings instead."));
            }
            if (options.pagination === 'top') {
                out.append(pagination());
            }
            out.append(feastButton(view), el(options.headerTag, { id: 'display' }, view.display));

            var hymn = hymnLink(view.hymn);
            if (hymn) {
                out.append(el('span', {}, [el('strong', {}, 'Chief Hymn: '), hymn]));
            }
            var color = view.color || '';
            out.append(el('p', {}, el('span', { id: 'color', 'class': color },
                'Liturgical Color: ' + color.charAt(0).toUpperCase() + color.slice(1))));

            var introit = el('div', { id: 'introit' });
            if (view.introit) {
                introit.append(el(tag, {}, 'Introit'), html('div', {}, view.introit));
            }
            introit.append.apply(introit, psalter(view, tag, 'Psalm Readings'));
            out.append(introit);

            out.append(el('div', { id: 'collect' }, view.collect ?
                [el(tag, {}, 'Collect'), html('p', {}, view.collect)] : []));

            // A third reading is the Old Testament lesson.
            out.append(
                reading('third-reading', tag, 'Old Testament Reading (TLH)', view.readings[2]),
                reading('first-reading', tag, 'First Reading', view.readings[0]),
                gradual(view, tag),
                reading('second-reading', tag, 'Second Reading', view.readings[1])
            );

            if (options.devotions) {
                out.append(el(tag, {}, 'Devotion from the Lutheran Herald'), devotions(date));
            }
            if (config.version === 'NKJV') {
                out.append(el('p', {}, el('i', {}, 'Scripture taken from the New King James Version\u00ae. Copyright \u00a9 1982 by Thomas Nelson. Used by permission. All rights reserved.')));
            }
            if (options.pagination === 'bottom') {
                out.append(pagination());
            }
            return out;
        },

        introit: function (options, content) {
            var view = dayView(selectedDate());
            var box = el('div', { id: 'introit' });
            if (view.introit) {
                box.append(el(options.readingsTag, {}, 'Introit'), content, html('div', {}, view.introit));
            } else {
                box.append.apply(box, psalter(view, options.readingsTag, 'Psalms'));
            }
            return [options.feastDay ? feastButton(view) : '', box];
        },

        lection: function (options, content) {
            var view = dayView(selectedDate());
            var tag = options.readingsTag;
            return [
                options.feastDay ? feastButton(view) : '',
                content,
                reading('first-reading', tag, 'First Reading', view.readings[0]),
                gradual(view, tag),
                reading('second-reading', tag, 'Second Reading', view.readings[1])
            ];
        },

        collect: function (options, content) {
            var view = dayView(selectedDate());
            var box = el('div', { id: 'collect' });
            if (view.collect) {
                box.append(el(options.readingsTag, {}, 'The Collect for the Day'), content, html('p', {}, view.collect));
            }
            return [options.feastDay ? feastButton(view) : '', box];
        },

        // [biblereadingsmin]
        summary: function (options) {
            var date = selectedDate();
            var day = calendar.dayInfo(date);
            var feast = calendar.festival(date);
            var heading = dayLink(options.entryUrl, CY.iso(date), {},
                el('div', { 'class': 'lectionary-day' }, day.display));
            if (feast) {
                heading.append(el('div', { 'class': 'lectionary-feast' }, feast.display));
            }
            // Old Testament lesson first, when there is one.
            var readings = day.readings.length > 2 ?
                [day.readings[2]].concat(day.readings.slice(0, 2)) : day.readings;
            var list = el('div', { 'class': 'lectionary-readings' }, readings.map(function (reference) {
                var row = html('div', { 'class': 'lectionary-reading' }, BIBLE_ICON);
                row.append(el('span', {}, reference));
                return row;
            }));
            var label = pad(date.getUTCDate()) + ' ' + MONTHS[date.getUTCMonth()] + ' ' + date.getUTCFullYear();
            return el('div', { 'class': 'lectionary-readings' }, [
                el('div', { 'class': 'lectionary-date' }, el('small', {}, label)), heading, list
            ]);
        },

        // [lectionary_upcoming]: yesterday through two days ahead.
        upcoming: function (options) {
            var center = selectedDate();
            var nodes = [];
            [-1, 0, 1, 2].forEach(function (offset) {
                var date = CY.addDays(center, offset);
                var feast = calendar.festival(date);
                var label = DAYS[date.getUTCDay()] + ', ' + MONTHS[date.getUTCMonth()].slice(0, 3) + ' ' + date.getUTCDate();
                var day = el('div', { 'class': 'mini-calendar-lectionary-day' }, calendar.dayInfo(date).display);
                if (feast) {
                    day.append(el('span', {}, ', ' + feast.display));
                }
                nodes.push(
                    el('div', { 'class': 'mini-calendar-lectionary-date' }, el('small', {}, label)),
                    dayLink(options.entryUrl, CY.iso(date), {}, day)
                );
            });
            return nodes;
        },

        // Calendar widget. The arrows browse months without changing the selected day.
        calendar: function (options, content, state) {
            var selected = selectedDate();
            var shown = state.month || selected;
            var year = shown.getUTCFullYear(), month = shown.getUTCMonth() + 1;
            var now = CY.iso(today());

            function arrow(label, key, offset) {
                return control(label, key, function (block) {
                    block.lutherald.month = CY.makeDate(year, month + offset, 1);
                    render(block);
                });
            }

            var title = el('h3', {}, [
                arrow('<', 'previous-month', -1),
                ' ' + year + ' / ' + pad(month) + ' ',
                arrow('>', 'next-month', 1)
            ]);
            var header = el('tr', {}, ['S', 'M', 'T', 'W', 'T', 'F', 'S'].map(function (letter) {
                return el('th', {}, letter);
            }));
            var table = el('table', { 'class': 'table table-bordered tlh-calendar' }, header);

            var cells = [];
            for (var i = 0; i < CY.makeDate(year, month, 1).getUTCDay(); i++) {
                cells.push(el('td'));
            }
            var count = CY.makeDate(year, month + 1, 0).getUTCDate();
            for (var number = 1; number <= count; number++) {
                var date = CY.makeDate(year, month, number);
                var key = CY.iso(date);
                var day = calendar.dayInfo(date);
                var feast = calendar.festival(date);
                var cell = el('td', { 'class': (key === now ? 'today ' : '') + day.color }, el('p', {}, String(number)));
                [day.display].concat(feast ? [feast.display] : []).forEach(function (name) {
                    cell.append(el('p', {}, dayLink(options.entryUrl, key, { rel: 'nofollow' }, name)));
                });
                cells.push(cell);
            }
            while (cells.length % 7) {
                cells.push(el('td'));
            }
            for (var start = 0; start < cells.length; start += 7) {
                table.append(el('tr', {}, cells.slice(start, start + 7)));
            }
            return el('div', { 'class': 'container' }, [title, table]);
        },

        // Lectionary table widget: the current church year.
        table: function () {
            var year = calendar.churchYear(today());
            var header = el('tr', {}, ['Date', 'Day', 'Epistle', 'Gospel'].map(function (name) {
                return el('th', {}, name);
            }));
            var body = el('tbody', {}, header);
            year.getTableDates().forEach(function (date) {
                var day = year.getDay(date);
                if (day) {
                    body.append(el('tr', { 'class': day.color }, [
                        shortDate(date).replace(/^(\w+) (\d+)/, '$2 $1'), day.display, day.readings[0], day.readings[1]
                    ].map(function (value) {
                        return el('td', {}, value);
                    })));
                }
            });
            return el('table', { 'class': 'lectionary-table' }, body);
        }
    };

    /* ---------- Start up ---------- */

    function addRefTagger() {
        if (window.refTagger || !document.querySelector('.lectionary-table')) {
            return;
        }
        window.refTagger = { settings: { bibleVersion: 'NKJV' } };
        document.body.append(el('script', { src: 'https://api.reftagger.com/v2/RefTagger.js' }));
    }

    function render(block) {
        try {
            if (!block.lutherald) {
                var template = block.querySelector('template');
                block.lutherald = {
                    options: JSON.parse(block.getAttribute('data-options') || '{}'),
                    content: template ? template.content : document.createDocumentFragment()
                };
            }
            var state = block.lutherald;
            var renderer = renderers[block.getAttribute('data-lutherald')];
            var result = renderer(state.options, state.content.cloneNode(true), state);
            block.replaceChildren.apply(block, [].concat(result));
        } catch (error) {
            console.error('Lutheran Herald:', error);
            block.textContent = 'The readings could not be displayed.';
        }
    }

    // types: redraw only these kinds of block. Omit to draw everything.
    function renderAll(types) {
        document.querySelectorAll('[data-lutherald]').forEach(function (block) {
            if (!types || types.indexOf(block.getAttribute('data-lutherald')) !== -1) {
                render(block);
            }
        });
        addRefTagger();
    }

    function loadJson(name) {
        return fetch(config.data[name]).then(function (response) {
            if (!response.ok) {
                throw new Error(name + ': ' + response.status);
            }
            return response.json();
        });
    }

    function start() {
        var names = ['feasts', 'ember', 'special', 'psalter', 'hymnals'];
        Promise.all(names.map(loadJson)).then(function (files) {
            var data = {};
            names.forEach(function (name, i) {
                data[name] = files[i];
            });
            calendar = CY.Calendar(data);
            hymnals = data.hymnals;
            renderAll();
            window.addEventListener('popstate', showDate);
        }).catch(function (error) {
            console.error('Lutheran Herald:', error);
            document.querySelectorAll('[data-lutherald]').forEach(function (block) {
                block.textContent = 'The church calendar could not be loaded.';
            });
        });
    }

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', start);
    } else {
        start();
    }
}());
