/*
 * Church year calculations. No DOM and no network, so it runs in the browser
 * and in Node (see tests/).
 *
 * All dates are UTC midnight Date objects, which keeps the arithmetic free of
 * time zone and daylight saving effects.
 */
(function (root, factory) {
    if (typeof module === 'object' && module.exports) {
        module.exports = factory();
    } else {
        root.LutheraldChurchYear = factory();
    }
}(typeof self !== 'undefined' ? self : this, function () {
    'use strict';

    var SUNDAY = 0;
    var WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
    var SEASONS = ['advent', 'christmas', 'epiphany', 'lententide', 'easter', 'ordinary_time'];
    var EXTRAS = ['introit', 'collect', 'gradual'];

    function makeDate(year, month, day) {
        return new Date(Date.UTC(year, month - 1, day));
    }

    function addDays(date, days) {
        return new Date(date.getTime() + days * 86400000);
    }

    function iso(date) {
        return date.toISOString().slice(0, 10);
    }

    // First given weekday on or after the date.
    function onOrAfter(date, weekday) {
        return addDays(date, (weekday - date.getUTCDay() + 7) % 7);
    }

    function nextWeekday(date, weekday) {
        return onOrAfter(addDays(date, 1), weekday);
    }

    function lastSundayBefore(date) {
        var previous = addDays(date, -1);
        return addDays(previous, -previous.getUTCDay());
    }

    // Gregorian computus.
    function easterSunday(year) {
        var a = year % 19;
        var b = Math.floor(year / 100);
        var c = year % 100;
        var h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30;
        var l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - (c % 4)) % 7;
        var m = Math.floor((a + 11 * h + 22 * l) / 451);
        var n = h + l - 7 * m + 114;
        return makeDate(year, Math.floor(n / 31), (n % 31) + 1);
    }

    function hasText(value) {
        return typeof value === 'string' && value.length > 5;
    }

    function has(object, key) {
        return Object.prototype.hasOwnProperty.call(object, key);
    }

    /*
     * The church year that begins with Advent of `year`.
     * data: { feasts, ember, special, psalter }, the parsed JSON files.
     */
    function ChurchYear(year, data) {
        this.year = year;
        this.data = data;
        this.easter = easterSunday(year + 1);
        this.setUpSeasons();
        this.loadMoveableFeasts();
        this.loadEmberDays();
    }

    ChurchYear.prototype = {
        setUpSeasons: function () {
            var pentecost = this.getPentecost();
            var starts = [
                this.getAdventSunday(1),
                this.getChristmas(),
                this.getEpiphany(),
                this.getGesima('septuagesima'),
                this.getEaster(),
                pentecost,
                nextWeekday(this.getLastSunday(), SUNDAY)
            ];
            var seasons = {};
            SEASONS.forEach(function (name, i) {
                seasons[name] = { start: iso(starts[i]), end: iso(addDays(starts[i + 1], -1)), days: {} };
            });
            this.seasons = seasons;
        },

        loadMoveableFeasts: function () {
            var self = this;
            var callbacks = {
                get_advent_sunday: this.getAdventSunday,
                get_christmas: this.getChristmas,
                get_christmas_day: this.getChristmasDay,
                get_epiphany: this.getEpiphany,
                check_epiphany_sunday: this.checkEpiphanySunday,
                get_transfiguration: this.getTransfiguration,
                get_gesima: this.getGesima,
                get_lent_start: this.getLentStart,
                get_lent: this.getLent,
                get_maundy_thursday: this.getMaundyThursday,
                get_goodfriday: this.getGoodFriday,
                get_easter: this.getEaster,
                get_eastertide: this.getEastertide,
                get_ascension: this.getAscension,
                get_pentecost: this.getPentecost,
                get_trinity_sunday: this.getTrinitySunday,
                check_ordinary_time: this.checkOrdinaryTime,
                get_last_sunday: this.getLastSunday
            };

            Object.keys(this.data.feasts).forEach(function (seasonName) {
                var season = self.seasons[seasonName];
                self.data.feasts[seasonName].forEach(function (week) {
                    var callback = week.callback;
                    var date = callbacks[callback['function']].call(self, callback.value);
                    if (!date) {
                        return;
                    }

                    var readings = [week.sunday_readings.epistle, week.sunday_readings.gospel];
                    if (has(week.sunday_readings, 'OT')) {
                        readings.push(week.sunday_readings.OT);
                    }

                    var entry = { display: week.display, readings: readings, color: week.color };
                    ['psalm', 'hymn'].forEach(function (key) {
                        if (has(week, key)) {
                            entry[key] = week[key];
                        }
                    });
                    EXTRAS.forEach(function (key) {
                        if (hasText(week[key])) {
                            entry[key] = week[key];
                        }
                    });
                    season.days[iso(date)] = entry;

                    if (!has(week, 'weekday_readings')) {
                        return;
                    }
                    Object.keys(week.weekday_readings).forEach(function (key, i) {
                        var day = addDays(date, i + 1);
                        var weekday = {
                            display: week.weekday_display.split('WEEKDAY').join(WEEKDAYS[day.getUTCDay()]),
                            readings: week.weekday_readings[key],
                            color: week.color
                        };
                        if (has(week, 'psalm')) {
                            weekday.psalm = week.psalm;
                        }
                        if (hasText(week.collect)) {
                            weekday.collect = week.collect;
                        }
                        season.days[iso(day)] = weekday;
                    });
                });
            });
        },

        loadEmberDays: function () {
            var self = this;
            // Advent's Ember Week follows the first Wednesday after St. Lucy, so
            // count from that week's Sunday to keep Friday and Saturday in it.
            var adventWednesday = nextWeekday(makeDate(this.year, 12, 13), WEEKDAYS.indexOf('Wednesday'));
            // September's follows the third Sunday of that month.
            var thirdSunday = onOrAfter(makeDate(this.year + 1, 9, 15), SUNDAY);
            var anchors = {
                advent: addDays(adventWednesday, -3),
                lententide: this.getLent(1),         // Invocavit
                easter: this.getEastertide(5),       // Rogate
                ordinary_time: this.getPentecost(),
                september: thirdSunday
            };

            Object.keys(this.data.ember).forEach(function (seasonName) {
                var days = self.data.ember[seasonName];
                Object.keys(days).forEach(function (weekday) {
                    var day = days[weekday];
                    var entry = {
                        display: seasonName === 'easter' ? 'Rogation ' + weekday : 'Ember ' + weekday + ' in ' +
                            { advent: 'Advent', lententide: 'Lent', ordinary_time: 'Pentecost', september: 'September' }[seasonName],
                        readings: [day.readings.epistle, day.readings.gospel],
                        color: seasonName === 'ordinary_time' ? 'red' : 'violet'
                    };
                    if (has(day.readings, 'OT')) {
                        entry.readings.push(day.readings.OT);
                    }
                    if (has(day, 'psalm')) {
                        entry.psalm = day.psalm;
                    }
                    EXTRAS.forEach(function (key) {
                        if (hasText(day[key])) {
                            entry[key] = day[key];
                        }
                    });
                    var date = nextWeekday(anchors[seasonName], WEEKDAYS.indexOf(weekday));
                    // September's days fall within Trinitytide.
                    var season = seasonName === 'september' ? 'ordinary_time' : seasonName;
                    self.seasons[season].days[iso(date)] = entry;
                });
            });
        },

        findSeason: function (date) {
            var key = iso(date);
            var seasons = this.seasons;
            return SEASONS.filter(function (name) {
                return key >= seasons[name].start && key <= seasons[name].end;
            })[0] || null;
        },

        getDay: function (date) {
            var season = this.findSeason(date);
            var key = iso(date);
            return season && has(this.seasons[season].days, key) ? this.seasons[season].days[key] : null;
        },

        getEaster: function () {
            return this.easter;
        },

        getLentStart: function () {
            return addDays(this.easter, -46);
        },

        getGoodFriday: function () {
            return addDays(this.easter, -2);
        },

        getMaundyThursday: function () {
            return addDays(this.easter, -3);
        },

        // offset: '+N days', '-N days', 'next Sunday' or '+N weeks Sunday'.
        getChristmas: function (offset) {
            var date = makeDate(this.year, 12, 25);
            if (!offset) {
                return date;
            }
            if (offset === 'next Sunday') {
                return nextWeekday(date, SUNDAY);
            }
            var match = /^([+-]\d+) (days?|weeks? sunday)$/i.exec(offset);
            if (!match) {
                throw new Error('Unsupported date offset: ' + offset);
            }
            var amount = parseInt(match[1], 10);
            return /^day/i.test(match[2]) ? addDays(date, amount) : onOrAfter(addDays(date, amount * 7), SUNDAY);
        },

        // Weekday feasts of Christmas give way to a Sunday.
        getChristmasDay: function (offset) {
            var date = this.getChristmas(offset);
            return date.getUTCDay() === SUNDAY ? null : date;
        },

        getAdventSunday: function (week) {
            if (week > 4) {
                return null;
            }
            var date = this.getChristmas();
            for (var i = 0; i < 5 - week; i++) {
                date = lastSundayBefore(date);
            }
            return date;
        },

        getEpiphany: function () {
            return makeDate(this.year + 1, 1, 6);
        },

        getEpiphanySundays: function () {
            var epiphany = this.getEpiphany();
            var count = Math.floor((this.getTransfiguration() - epiphany) / (7 * 86400000));
            var sundays = [nextWeekday(epiphany, SUNDAY)];
            for (var i = 1; i < count; i++) {
                sundays[i] = onOrAfter(addDays(epiphany, i * 7), SUNDAY);
            }
            return sundays;
        },

        checkEpiphanySunday: function (sunday) {
            return this.getEpiphanySundays()[sunday - 1] || null;
        },

        getTransfiguration: function () {
            return lastSundayBefore(this.getGesima('septuagesima'));
        },

        getGesima: function (name) {
            var days = { quinquagesima: 3, sexagesima: 10, septuagesima: 17 };
            return addDays(this.getLentStart(), -(days[name] || 3));
        },

        getLent: function (sunday) {
            var start = this.getLentStart();
            return sunday === 1 ? nextWeekday(start, SUNDAY) : onOrAfter(addDays(start, (sunday - 1) * 7), SUNDAY);
        },

        getEastertide: function (sunday) {
            return onOrAfter(addDays(this.easter, sunday * 7), SUNDAY);
        },

        getPentecost: function () {
            return this.getEastertide(7);
        },

        getAscension: function () {
            return addDays(this.getPentecost(), -10);
        },

        getTrinitySunday: function () {
            return nextWeekday(this.getPentecost(), SUNDAY);
        },

        getTrinitySundays: function () {
            var trinity = this.getTrinitySunday();
            var count = Math.floor((this.getLastSunday() - trinity) / (7 * 86400000));
            var sundays = [];
            for (var i = 0; i < count; i++) {
                sundays[i] = addDays(trinity, (i + 1) * 7);
            }
            return sundays;
        },

        checkOrdinaryTime: function (sunday) {
            return this.getTrinitySundays()[sunday - 1] || null;
        },

        getLastSunday: function (offset) {
            var date = onOrAfter(addDays(makeDate(this.year + 1, 12, 25), -35), SUNDAY);
            if (offset) {
                var match = /^-(\d+) weeks? Sunday$/i.exec(offset);
                if (!match) {
                    throw new Error('Unsupported date offset: ' + offset);
                }
                date = onOrAfter(addDays(date, -7 * parseInt(match[1], 10)), SUNDAY);
            }
            return date;
        },

        // The Sundays and major days listed by the lectionary table.
        getTableDates: function () {
            var self = this;
            var christmas = [this.getChristmas(), this.getChristmas('next Sunday'), this.getChristmas('+1 weeks Sunday')]
                .filter(function (date) {
                    return self.findSeason(date) === 'christmas';
                });
            var lent = [1, 2, 3, 4, 5, 6].map(function (i) {
                return self.getLent(i);
            });
            var eastertide = [1, 2, 3, 4, 5].map(function (i) {
                return self.getEastertide(i);
            });

            return [].concat(
                [1, 2, 3, 4].map(function (i) {
                    return self.getAdventSunday(i);
                }),
                [this.getChristmas('-1 days')],
                christmas,
                [this.getEpiphany()],
                this.getEpiphanySundays(),
                [this.getTransfiguration()],
                [this.getGesima('septuagesima'), this.getGesima('sexagesima'), this.getGesima('quinquagesima'), this.getLentStart()],
                lent,
                [this.getMaundyThursday(), this.getGoodFriday(), this.getEaster()],
                eastertide,
                [this.getAscension(), this.getEastertide(6), this.getPentecost(), this.getTrinitySunday()],
                this.getTrinitySundays()
            );
        }
    };

    /* Look-ups by date across church years. */
    function Calendar(data) {
        var years = {};

        function year(n) {
            if (!years[n]) {
                years[n] = new ChurchYear(n, data);
            }
            return years[n];
        }

        // The church year containing the date.
        function churchYear(date) {
            var current = year(date.getUTCFullYear());
            return current.findSeason(date) ? current : year(date.getUTCFullYear() - 1);
        }

        function festival(date) {
            var monthDay = (date.getUTCMonth() + 1) + '-' + date.getUTCDate();
            return data.special.filter(function (feast) {
                return feast.date === monthDay;
            })[0] || null;
        }

        // Day entry plus the daily psalter on days without an introit.
        function dayInfo(date) {
            var day = churchYear(date).getDay(date);
            if (!day) {
                return null;
            }
            var info = {};
            Object.keys(day).forEach(function (key) {
                info[key] = day[key];
            });
            if (!has(info, 'introit')) {
                info.daily_psalter = data.psalter[date.getUTCDate()];
            }
            return info;
        }

        return { churchYear: churchYear, dayInfo: dayInfo, festival: festival };
    }

    return { Calendar: Calendar, ChurchYear: ChurchYear, makeDate: makeDate, addDays: addDays, iso: iso };
}));
