// Run with: node --test tests/
'use strict';
const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const CY = require('../inc/js/church-year.js');

const load = (name) => JSON.parse(fs.readFileSync(path.join(__dirname, '../inc/calendar', name), 'utf8').replace(/^\uFEFF/, ''));
const calendar = CY.Calendar({
    feasts: load('moveable_feasts.json'),
    ember: load('ember_days.json'),
    special: load('specialfeasts.json'),
    psalter: load('monthly_psalter.json')
});
const day = (y, m, d) => calendar.dayInfo(CY.makeDate(y, m, d));

test('every day from 2025 to 2039 has a title and two readings', () => {
    for (let date = CY.makeDate(2025, 1, 1); date < CY.makeDate(2040, 1, 1); date = CY.addDays(date, 1)) {
        const info = calendar.dayInfo(date);
        assert.ok(info && info.display && info.readings[0] && info.readings[1], CY.iso(date));
    }
});

test('known days', () => {
    assert.strictEqual(day(2026, 12, 6).display, 'Populus Sion, Second Sunday of Advent');
    assert.strictEqual(day(2026, 12, 25).display, 'Christmas Day, The Feast of the Nativity of Our Lord');
    assert.strictEqual(CY.iso(calendar.churchYear(CY.makeDate(2027, 3, 28)).getEaster()), '2027-03-28');
});

test('a saint\'s day is found by month and day', () => {
    assert.strictEqual(calendar.festival(CY.makeDate(2027, 11, 30)).display, 'St. Andrew, Apostle');
});

test('feast data is well formed', () => {
    for (const feast of load('specialfeasts.json')) {
        assert.match(feast.color, /^(white|red|violet|green|black)$/, feast.display);
        assert.ok(feast.readings.epistle && feast.readings.gospel, feast.display);
        assert.ok(!feast.collect.includes('<'), feast.display + ' collect is plain text');
        for (const part of [feast.introit, feast.gradual]) {
            assert.match(part, /^<p>.*<\/p>$/, feast.display);
        }
    }
});

test("Advent Ember days are one week's Wednesday, Friday and Saturday after St. Lucy", () => {
    for (let year = 2025; year < 2040; year++) {
        const found = [];
        for (let date = CY.makeDate(year, 12, 1); date < CY.makeDate(year, 12, 31); date = CY.addDays(date, 1)) {
            if (/^Ember/.test(calendar.dayInfo(date).display)) {
                found.push(date);
            }
        }
        assert.strictEqual(found.length, 3, String(year));
        assert.ok(found[0] > CY.makeDate(year, 12, 13), String(year));
        assert.deepStrictEqual(found.map((d) => d.getUTCDay()), [3, 5, 6], String(year));
        assert.strictEqual(found[2] - found[0], 3 * 86400000, String(year));
    }
});

test('Ember days are named for their season', () => {
    assert.strictEqual(day(2027, 2, 17).display, 'Ember Wednesday in Lent');
    assert.strictEqual(day(2027, 5, 21).display, 'Ember Friday in Pentecost');
    assert.strictEqual(day(2027, 12, 18).display, 'Ember Saturday in Advent');
    assert.strictEqual(day(2027, 5, 3).display, 'Rogation Monday');
});

test('September Ember days follow the third Sunday of September', () => {
    assert.strictEqual(day(2021, 9, 22).display, 'Ember Wednesday in September'); // 2021 printed calendar
    assert.strictEqual(day(2021, 9, 24).display, 'Ember Friday in September');
    assert.strictEqual(day(2023, 9, 20).display, 'Ember Wednesday in September');
    assert.deepStrictEqual(day(2021, 9, 25).readings, ['Hebrews 9:2-12', 'Luke 13:6-17', 'Leviticus 23:26-32']);
    assert.strictEqual(day(2021, 9, 25).color, 'violet');
    for (let year = 2025; year < 2040; year++) {
        let count = 0;
        for (let d = 1; d <= 30; d++) {
            count += / in September$/.test(day(year, 9, d).display) ? 1 : 0;
        }
        assert.strictEqual(count, 3, String(year));
    }
});

test('September 2026 matches the printed calendar', () => {
    assert.match(day(2026, 9, 13).display, /15th Sunday|Fifteenth/i);
    assert.strictEqual(day(2026, 9, 23).display, 'Ember Wednesday in September');
    assert.strictEqual(day(2026, 9, 25).display, 'Ember Friday in September');
    assert.strictEqual(day(2026, 9, 26).display, 'Ember Saturday in September');
    assert.strictEqual(calendar.festival(CY.makeDate(2026, 9, 21)).display, 'St. Matthew, Apostle and Evangelist');
    assert.strictEqual(calendar.festival(CY.makeDate(2026, 9, 29)).display, 'St. Michael and All Angels');
});
