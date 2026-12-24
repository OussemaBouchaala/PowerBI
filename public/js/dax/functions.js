// Every DAX function of the sandbox: "SIGNATURE": [help, run(engine, context, argument nodes)].
// The signature also gives the argument check, the function list and the hints shown while typing.

import { DaxError } from "./parse.js";
import { BLANK, isBlank, isDate, toNum, toBool, toStr, compare, iso, parts, addDays, daysBetween, weekday, daysInMonth, shift, period, format } from "./values.js";

// ---- adapters: how a function reads its arguments
const val = (e, c, a) => (a ? e.scalar(e.eval(a, c)) : BLANK);
const plain = (f) => (e, c, args) => f(...args.map((a) => val(e, c, a)));
const math = (f) => plain((x, ...more) => (isBlank(x) ? BLANK : f(toNum(x), ...more.map(toNum)))); // blank in, blank out
const each = (e, c, t, x) => e.tableOf(t, c, "What an iterator goes through").rows.map((r) => val(e, { ...c, rows: [...c.rows, r] }, x));
const over = (f) => [
  (e, c, [a]) => { const { table, col } = columnOf(e, a); return f(e.visible(table, c.fc).map((i) => e.value(table, i, col))); }, // SUM(column)
  (e, c, [t, x]) => f(each(e, c, t, x)), // SUMX(table, expression)
];
const columnOf = (e, a) => {
  if (a?.t !== "col") throw new DaxError("This function expects a column reference, like Sales[Quantity].", "To aggregate a calculation per row, use the X version, e.g. SUMX(Sales, ...).");
  return e.column(a);
};

// ---- aggregations of a list of values
const numbers = (vs) => vs.filter((v) => !isBlank(v)).map((v) => {
  if (typeof v === "number") return v;
  throw new DaxError("This function adds up or averages numbers, and it was given text, dates or TRUE/FALSE.", "To count such values use COUNT, COUNTROWS or DISTINCTCOUNT.");
});
const total = (ns) => ns.reduce((s, n) => s + n, 0);
const ofNumbers = (f) => (vs) => { const n = numbers(vs); return n.length ? f(n) : BLANK; };
const best = (sign) => (vs) => vs.filter((v) => !isBlank(v)).reduce((m, v) => (isBlank(m) || compare(v, m) * sign > 0 ? v : m), BLANK);
const count = (test) => (vs) => vs.filter(test).length || BLANK;
const variance = (n, sample = 0) => { const mean = total(n) / n.length; return total(n.map((v) => (v - mean) ** 2)) / (n.length - sample); };
const percentile = (vs, k) => { const s = numbers(vs).sort((a, b) => a - b), at = k * (s.length - 1), lo = Math.floor(at); return s.length ? s[lo] + (at - lo) * ((s[lo + 1] ?? s[lo]) - s[lo]) : BLANK; };

const [sum, sumx] = over(ofNumbers(total));
const [average, averagex] = over(ofNumbers((n) => total(n) / n.length));
const [min, minx] = over(best(-1));
const [max, maxx] = over(best(1));
const [cnt, countx] = over(count((v) => !isBlank(v) && typeof v !== "boolean"));
const [median, medianx] = over((vs) => percentile(vs, 0.5));

// ---- dates
const dateList = (e, a, c) => {
  const col = columnOf(e, a), { dateTable: d } = e.model;
  if (col.table !== d.table || col.col !== d.col) throw new DaxError(`Time intelligence needs the date column of the marked date table: '${d.table}'[${d.col}].`, "It works on a complete calendar. Use 'Date'[Date], not Sales[OrderDate].");
  return e.visible(d.table, c.fc).map((i) => e.value(d.table, i, d.col)).sort();
};
const dateTable = (e, dates) => {
  const { table, col } = e.model.dateTable, exists = new Set(e.model.tables[table].map((r) => r[col]));
  return e.list([{ table, col }], [...new Set(dates)].filter((d) => exists.has(d)).sort().map((d) => [d]));
};
const between = (from, to) => { const out = []; for (let d = from; d <= to; d = addDays(d, 1)) out.push(d); return out; };
const dates = (f) => (e, c, [a, ...rest]) => { const list = dateList(e, a, c); return dateTable(e, list.length ? f(list, ...rest.map((x) => val(e, c, x))) : []); };
const unitOf = (u) => { if (/^(DAY|MONTH|QUARTER|YEAR)$/.test(u)) return u; throw new DaxError("The interval must be DAY, MONTH, QUARTER or YEAR."); };
const toDate = (unit) => dates((list, yearEnd) => {
  const last = list.at(-1);
  if (!yearEnd) return between(period(last, unit)[0], last);
  const [m, d] = yearEnd.split(/\D/).slice(-2).map(Number), [y] = parts(last); // "06-30": the year ends on June 30
  return between(addDays(iso(last > iso(y, m, d) ? y : y - 1, m, d), 1), last);
});
const totalToDate = (name) => (e, c, [x, d, third, fourth]) => {
  const yearEnd = third?.t === "lit" ? third : fourth;
  return FUNCTIONS.CALCULATE.run(e, c, [x, { t: "call", fn: name, args: yearEnd ? [d, yearEnd] : [d] }, ...(third && third !== yearEnd ? [third] : [])]);
};
// Shifts each date; a complete month moves to the complete target month, so February 28 can become February 29.
const shiftDates = (list, n, unit) => {
  if (unit === "DAY") return list.map((d) => addDays(d, n));
  const perMonth = Object.groupBy(list, (d) => d.slice(0, 7));
  return list.flatMap((d) => {
    const [y, m, day] = parts(d), whole = perMonth[d.slice(0, 7)].length === daysInMonth(y, m), [ty, tm] = parts(shift(iso(y, m, 1), n, unit));
    const last = daysInMonth(ty, tm), from = Math.min(day, last);
    return between(iso(ty, tm, from), iso(ty, tm, whole && day === daysInMonth(y, m) ? last : from));
  });
};
const near = (unit, n) => dates((list) => between(...period(n < 0 && unit !== "YEAR" ? list[0] : list.at(-1), unit, n)));

// The last value of a column where the expression is not blank: that value as a table, or the expression there.
const lastNonBlank = (wantValue) => (e, c, [a, x]) => {
  const col = columnOf(e, a);
  for (const k of e.distinct(col, c.fc).reverse()) {
    const row = { ...c, rows: [...c.rows, { cols: [col], vals: [k] }] };
    const v = val(e, wantValue ? e.modify(row, []) : row, x); // only LASTNONBLANKVALUE turns the row into a filter
    if (!isBlank(v)) return wantValue ? v : e.list([col], [[k]]);
  }
  return wantValue ? BLANK : e.list([col], []);
};

// ---- tables
const named = (e, t, c) => { // a table's rows with every column spelled out, ready for extra ones
  const { cols, rows } = e.tableOf(t, c, "The first argument");
  return { cols, rows: rows.map((r) => ({ r, vals: cols.map((x) => e.cell(r, x, c.fc.links)) })) };
};
const pairs = (list) => list.flatMap((x, i) => (i % 2 ? [] : [[x, list[i + 1]]]));
const withColumns = (keep) => (e, c, [t, ...rest]) => {
  const { cols, rows } = named(e, t, c), extra = pairs(rest);
  return e.list([...(keep ? cols : []), ...extra.map(([n]) => ({ table: "", col: toStr(val(e, c, n)) }))],
    rows.map(({ r, vals }) => [...(keep ? vals : []), ...extra.map(([, x]) => val(e, { ...c, rows: [...c.rows, r] }, x))]));
};
const sharedRows = (wanted) => (e, c, [a, b]) => {
  const x = named(e, a, c), inB = new Set(named(e, b, c).rows.map((r) => JSON.stringify(r.vals)));
  return e.list(x.cols, x.rows.map((r) => r.vals).filter((v) => inB.has(JSON.stringify(v)) === wanted));
};
const values = (e, c, [a]) => (a.t === "col" ? e.list([e.column(a)], e.distinct(e.column(a), c.fc).map((v) => [v])) : e.tableOf(a, c, "The argument"));
const onlyInCalculate = (name) => () => { throw new DaxError(`${name} only works as a filter argument of CALCULATE.`); };
const rounding = (f) => math((x, d = 0) => { const p = 10 ** d; return Math.sign(x) * f(Number((Math.abs(x) * p).toPrecision(15))) / p; });

const GROUPS = {
  Aggregate: {
    "SUM(column)": ["Adds up the numbers of a column.", sum],
    "AVERAGE(column)": ["Arithmetic mean of a column.", average],
    "MIN(column, [other])": ["Smallest value of a column, or of two values.", (e, c, a) => (a[1] ? best(-1)(a.map((x) => val(e, c, x))) : min(e, c, a))],
    "MAX(column, [other])": ["Largest value of a column, or of two values.", (e, c, a) => (a[1] ? best(1)(a.map((x) => val(e, c, x))) : max(e, c, a))],
    "COUNT(column)": ["Counts the values that are not blank: numbers, dates or text.", cnt],
    "COUNTA(column)": ["Counts the values that are not blank, of any type.", over(count((v) => !isBlank(v)))[0]],
    "COUNTBLANK(column)": ["Counts the blank values.", over(count((v) => isBlank(v) || v === ""))[0]],
    "DISTINCTCOUNT(column)": ["Counts the different values.", (e, c, [a]) => e.distinct(columnOf(e, a), c.fc).length || BLANK],
    "COUNTROWS([table])": ["Counts the rows of a table.", (e, c, [t]) => { if (!t) throw new DaxError("COUNTROWS needs a table here, e.g. COUNTROWS(Sales)."); return e.tableOf(t, c, "The argument of COUNTROWS").rows.length || BLANK; }],
    "MEDIAN(column)": ["The middle value: half the values are below it.", median],
    "PERCENTILE.INC(column, k)": ["The value below which a share k (0 to 1) of the values fall.", (e, c, [a, k]) => over((vs) => percentile(vs, toNum(val(e, c, k))))[0](e, c, [a])],
    "STDEV.P(column)": ["Standard deviation: how spread out the values are.", over(ofNumbers((n) => Math.sqrt(variance(n))))[0]],
    "STDEV.S(column)": ["Standard deviation estimated from a sample.", over(ofNumbers((n) => (n.length > 1 ? Math.sqrt(variance(n, 1)) : BLANK)))[0]],
    "VAR.P(column)": ["Variance of the values.", over(ofNumbers((n) => variance(n)))[0]],
  },
  Iterate: {
    "SUMX(table, expression)": ["Evaluates the expression on each row, then adds up.", sumx],
    "AVERAGEX(table, expression)": ["Evaluates the expression on each row, then averages.", averagex],
    "MINX(table, expression)": ["Smallest result of the expression over the rows.", minx],
    "MAXX(table, expression)": ["Largest result of the expression over the rows.", maxx],
    "COUNTX(table, expression)": ["Counts the rows where the expression is not blank.", countx],
    "MEDIANX(table, expression)": ["Middle result of the expression over the rows.", medianx],
    "CONCATENATEX(table, expression, [separator], [orderBy], [order])": ["Joins the results of the expression into one text.", (e, c, [t, x, sep, by, dir]) => {
      const text = each(e, c, t, x).map(toStr);
      const order = by ? each(e, c, t, by) : [], sign = val(e, c, dir) === "DESC" ? -1 : 1;
      return [...text.keys()].sort((a, b) => (by ? sign * compare(order[a], order[b]) : 0)).map((i) => text[i]).join(toStr(val(e, c, sep)));
    }],
    "RANKX(table, expression, [value], [order], [ties])": ["Position of the current value among the results over the table.", (e, c, [t, x, v, order, ties]) => {
      const mine = v && v.t !== "empty" ? val(e, c, v) : val(e, c, x), asc = /^(ASC|1|TRUE)$/i.test(toStr(val(e, c, order)));
      const better = each(e, c, t, x).filter((o) => (asc ? compare(o, mine) < 0 : compare(o, mine) > 0)); // blank counts as 0
      return 1 + (val(e, c, ties) === "DENSE" ? new Set(better).size : better.length);
    }],
  },
  Filter: {
    "CALCULATE(expression, [filter], ...)": ["Evaluates an expression in a filter context you change.", (e, c, [x, ...filters]) => e.scalar(e.eval(x, e.modify(c, filters)))],
    "CALCULATETABLE(table, [filter], ...)": ["Same as CALCULATE, for a table.", (e, c, [x, ...filters]) => e.tableOf(x, e.modify(c, filters), "The first argument of CALCULATETABLE")],
    "FILTER(table, condition)": ["The rows of a table that meet a condition.", (e, c, [t, x]) => {
      const tbl = e.tableOf(t, c, "The first argument of FILTER");
      return { ...tbl, rows: tbl.rows.filter((r) => toBool(val(e, { ...c, rows: [...c.rows, r] }, x))) };
    }],
    "ALL([table or column], ...)": ["Every row or value, ignoring filters. Inside CALCULATE it removes filters.", (e, c, args) => {
      if (args[0]?.t !== "col") { const t = e.tableName(args[0]); return e.base(t, e.links[t][t]); }
      const cols = args.map((a) => columnOf(e, a)), { table } = cols[0];
      const seen = new Map(e.links[table][table].map((i) => cols.map((x) => e.value(table, i, x.col))).map((r) => [JSON.stringify(r), r]));
      return e.list(cols, [...seen.values()]);
    }],
    "REMOVEFILTERS([table or column], ...)": ["Removes filters inside CALCULATE.", onlyInCalculate("REMOVEFILTERS")],
    "ALLEXCEPT(table, column, ...)": ["Removes every filter of a table except on the columns you name.", onlyInCalculate("ALLEXCEPT")],
    "ALLSELECTED([table or column], ...)": ["Goes back to what slicers and page filters select, ignoring the visual's own rows.", onlyInCalculate("ALLSELECTED")],
    "KEEPFILTERS(filter)": ["Adds a filter to the existing ones instead of replacing them.", onlyInCalculate("KEEPFILTERS")],
    "USERELATIONSHIP(column, column)": ["Switches on an inactive relationship for one calculation.", onlyInCalculate("USERELATIONSHIP")],
    "CROSSFILTER(column, column, direction)": ["Changes a relationship's filter direction for one calculation (BOTH).", onlyInCalculate("CROSSFILTER")],
    "TREATAS(table, column, ...)": ["Makes a list of values filter model columns.", (e, c, [t, ...cols]) => e.list(cols.map((a) => columnOf(e, a)), named(e, t, c).rows.map((r) => r.vals))],
    "VALUES(column or table)": ["The distinct values visible in the current filter context.", values],
    "DISTINCT(column or table)": ["The distinct values visible in the current filter context.", values],
    "SELECTEDVALUE(column, [alternate])": ["The value when exactly one is visible, else blank or the alternate.", (e, c, [a, alt]) => { const v = e.distinct(columnOf(e, a), c.fc); return v.length === 1 ? v[0] : val(e, c, alt); }],
    "HASONEVALUE(column)": ["TRUE when exactly one value is visible.", (e, c, [a]) => e.distinct(columnOf(e, a), c.fc).length === 1],
    "ISFILTERED(column)": ["TRUE when the column itself is filtered.", (e, c, [a]) => { const x = columnOf(e, a); return c.fc.filters.some((f) => f.cols.some((y) => y.table === x.table && (y.col === x.col || y.col === "#"))); }],
    "ISINSCOPE(column)": ["TRUE on the rows a visual groups by this column, FALSE on its total.", (e, c, [a]) => { const x = columnOf(e, a); return c.view.scope.some((y) => y.table === x.table && y.col === x.col); }],
  },
  Tables: {
    "RELATED(column)": ["From a row on the many side, reads a column of the one side.", (e, c, [a]) => {
      const x = columnOf(e, a);
      for (const r of c.rows.toReversed()) { const v = r.table && e.cell(r, x, c.fc.links); if (r.table && v !== undefined) return v; }
      throw new DaxError(`RELATED(${x.table}[${x.col}]) needs a current row in a table related to ${x.table}.`, "Use it in a calculated column, or inside an iterator over the many side, e.g. SUMX(Sales, ...).");
    }],
    "RELATEDTABLE(table)": ["From a row on the one side, the matching rows of the many side.", (e, c, [t]) => { const name = e.tableName(t); return e.base(name, e.visible(name, e.transition(c))); }],
    "LOOKUPVALUE(result, search, value, ...)": ["Finds the one row where search equals value and returns another column of it.", (e, c, [a, ...rest]) => {
      const x = columnOf(e, a), tests = pairs(rest).map(([k, v]) => [columnOf(e, k).col, val(e, c, v)]);
      const found = new Set(e.links[x.table][x.table].filter((i) => tests.every(([col, v]) => compare(e.value(x.table, i, col), v) === 0)).map((i) => e.value(x.table, i, x.col)));
      if (found.size > 1) throw new DaxError("LOOKUPVALUE found several different results.", "Search on columns that identify one row.");
      return [...found][0] ?? BLANK;
    }],
    "TOPN(n, table, [orderBy], [order])": ["The first n rows by an expression; ties are all kept.", (e, c, [n, t, x, dir]) => {
      const tbl = e.tableOf(t, c, "The second argument of TOPN"), k = toNum(val(e, c, n)), sign = val(e, c, dir) === "ASC" ? 1 : -1;
      const by = x ? each(e, c, t, x) : tbl.rows.map(() => 0);
      const order = [...by.keys()].sort((a, b) => sign * compare(by[a], by[b]));
      return { ...tbl, rows: k < 1 ? [] : order.filter((i) => order.length <= k || sign * compare(by[i], by[order[k - 1]]) <= 0).map((i) => tbl.rows[i]) };
    }],
    "SUMMARIZE(table, column, ...)": ["The existing combinations of columns, also from related tables.", (e, c, [t, ...cols]) => {
      const refs = cols.map((a) => columnOf(e, a)), rows = e.tableOf(t, c, "The first argument of SUMMARIZE").rows.map((r) => refs.map((x) => e.cell(r, x, c.fc.links)));
      return e.list(refs, [...new Map(rows.map((r) => [JSON.stringify(r), r])).values()]);
    }],
    "ADDCOLUMNS(table, name, expression, ...)": ["A table with extra calculated columns.", withColumns(true)],
    "SELECTCOLUMNS(table, name, expression, ...)": ["A new table made only of the columns you list.", withColumns(false)],
    "CALENDAR(start, end)": ["One row per day between two dates.", (e, c, [a, b]) => e.list([{ table: "", col: "Date" }], between(mustBeDate(val(e, c, a)), mustBeDate(val(e, c, b))).map((d) => [d]))],
    "UNION(table, table)": ["The rows of both tables, repeated ones included.", (e, c, [a, b]) => { const x = named(e, a, c), y = named(e, b, c); return e.list(x.cols, [...x.rows, ...y.rows].map((r) => r.vals)); }],
    "INTERSECT(table, table)": ["The rows of the first table that are also in the second.", sharedRows(true)],
    "EXCEPT(table, table)": ["The rows of the first table that are not in the second.", sharedRows(false)],
  },
  Time: {
    "TOTALYTD(expression, dates, [filter], [yearEnd])": ["The expression from the start of the year to the last visible date.", totalToDate("DATESYTD")],
    "TOTALQTD(expression, dates, [filter])": ["Same, from the start of the quarter.", totalToDate("DATESQTD")],
    "TOTALMTD(expression, dates, [filter])": ["Same, from the start of the month.", totalToDate("DATESMTD")],
    "DATESYTD(dates, [yearEnd])": ["Dates from the start of the year to the last visible date.", toDate("YEAR")],
    "DATESQTD(dates)": ["Dates from the start of the quarter to the last visible date.", toDate("QUARTER")],
    "DATESMTD(dates)": ["Dates from the start of the month to the last visible date.", toDate("MONTH")],
    "SAMEPERIODLASTYEAR(dates)": ["The visible dates, one year earlier.", dates((list) => shiftDates(list, -1, "YEAR"))],
    "DATEADD(dates, n, interval)": ["The visible dates moved by n days, months, quarters or years.", dates((list, n, u) => shiftDates(list, toNum(n), unitOf(u)))],
    "PARALLELPERIOD(dates, n, interval)": ["The whole period n intervals away.", dates((list, n, u) => between(period(list[0], unitOf(u), n)[0], period(list.at(-1), u, n)[1]))],
    "DATESINPERIOD(dates, start, n, interval)": ["n intervals counted from a start date, e.g. the last 3 months.", dates((_, start, n, u) => { const end = shift(start, toNum(n), unitOf(u)); return n < 0 ? between(addDays(end, 1), start) : between(start, addDays(end, -1)); })],
    "DATESBETWEEN(dates, start, end)": ["Dates between two dates; blank means from the first or to the last.", dates((list, a, b) => between(a ?? list[0], b ?? list.at(-1)))],
    "PREVIOUSMONTH(dates)": ["The whole month before.", near("MONTH", -1)],
    "PREVIOUSQUARTER(dates)": ["The whole quarter before.", near("QUARTER", -1)],
    "PREVIOUSYEAR(dates)": ["The whole year before.", near("YEAR", -1)],
    "NEXTMONTH(dates)": ["The whole month after.", near("MONTH", 1)],
    "FIRSTDATE(dates)": ["The first visible date.", dates((list) => [list[0]])],
    "LASTDATE(dates)": ["The last visible date.", dates((list) => [list.at(-1)])],
    "LASTNONBLANK(column, expression)": ["The last value of the column where the expression is not blank.", lastNonBlank(false)],
    "LASTNONBLANKVALUE(column, expression)": ["The expression at the last value of the column where it is not blank.", lastNonBlank(true)],
  },
  Logic: {
    "IF(condition, then, [else])": ["One of two results, depending on a condition.", (e, c, [x, a, b]) => val(e, c, toBool(val(e, c, x)) ? a : b)],
    "SWITCH(expression, value, result, ...)": ["The result next to the first value that matches; a last odd argument is the else.", (e, c, [x, ...rest]) => {
      const v = val(e, c, x);
      for (const [test, result] of pairs(rest)) { if (!result) return val(e, c, test); if (compare(v, val(e, c, test)) === 0) return val(e, c, result); }
      return BLANK;
    }],
    "AND(a, b)": ["TRUE when both are true. Same as &&.", plain((a, b) => toBool(a) && toBool(b))],
    "OR(a, b)": ["TRUE when one is true. Same as ||.", plain((a, b) => toBool(a) || toBool(b))],
    "NOT(condition)": ["The opposite of a condition.", plain((a) => !toBool(a))],
    "TRUE()": ["TRUE.", () => true],
    "FALSE()": ["FALSE.", () => false],
    "BLANK()": ["A blank value.", () => BLANK],
    "ISBLANK(value)": ["TRUE when the value is blank.", plain(isBlank)],
    "COALESCE(value, ...)": ["The first value that is not blank.", (e, c, args) => { for (const a of args) { const v = val(e, c, a); if (!isBlank(v)) return v; } return BLANK; }],
    "IFERROR(value, alternate)": ["The alternate when the value is an error.", (e, c, [a, b]) => {
      try { const v = val(e, c, a); if (typeof v !== "number" || Number.isFinite(v)) return v; } catch (err) { if (!(err instanceof DaxError)) throw err; }
      return val(e, c, b);
    }],
  },
  Math: {
    "DIVIDE(numerator, denominator, [alternate])": ["Division that gives blank (or the alternate) instead of an error when dividing by 0 or blank.", plain((a, b, alt = BLANK) => (isBlank(b) || toNum(b) === 0 ? alt : isBlank(a) ? BLANK : toNum(a) / toNum(b)))],
    "ROUND(number, digits)": ["Rounds to a number of decimals.", rounding(Math.round)],
    "ROUNDUP(number, digits)": ["Rounds away from zero.", rounding(Math.ceil)],
    "ROUNDDOWN(number, digits)": ["Rounds towards zero.", rounding(Math.floor)],
    "INT(number)": ["Rounds down to a whole number.", math(Math.floor)],
    "ABS(number)": ["Removes the sign.", math(Math.abs)],
    "MOD(number, divisor)": ["Remainder of a division.", math((a, b) => a - b * Math.floor(a / b))],
    "SQRT(number)": ["Square root.", math(Math.sqrt)],
  },
  Text: {
    "FORMAT(value, format)": ["Turns a number or date into text, e.g. \"#,##0\", \"0.0%\", \"MMM YYYY\".", plain((v, f) => format(v, toStr(f)))],
    "CONCATENATE(a, b)": ["Joins two texts. Same as &.", plain((a, b) => toStr(a) + toStr(b))],
    "UPPER(text)": ["Capital letters.", plain((s) => toStr(s).toUpperCase())],
    "LOWER(text)": ["Small letters.", plain((s) => toStr(s).toLowerCase())],
    "TRIM(text)": ["Removes extra spaces.", plain((s) => toStr(s).trim().replace(/ +/g, " "))],
    "LEN(text)": ["Number of characters.", plain((s) => toStr(s).length)],
    "LEFT(text, n)": ["The first n characters.", plain((s, n = 1) => toStr(s).slice(0, n))],
    "RIGHT(text, n)": ["The last n characters.", plain((s, n = 1) => toStr(s).slice(Math.max(0, toStr(s).length - n)))],
    "MID(text, start, n)": ["n characters from a position; the first is 1.", plain((s, i, n) => toStr(s).slice(i - 1, i - 1 + n))],
    "SUBSTITUTE(text, old, new)": ["Replaces every occurrence of a text.", plain((s, a, b) => toStr(s).replaceAll(toStr(a), toStr(b)))],
    "CONTAINSSTRING(text, search)": ["TRUE when a text contains another, ignoring case.", plain((s, x) => toStr(s).toLowerCase().includes(toStr(x).toLowerCase()))],
    "USERPRINCIPALNAME()": ["The signed-in user's email. In this sandbox: salma@velotunis.tn.", (e) => e.model.user || "salma@velotunis.tn"],
  },
  Dates: {
    "DATE(year, month, day)": ["A date from its parts.", plain((y, m, d) => iso(toNum(y), toNum(m), toNum(d)))],
    "YEAR(date)": ["The year.", datePart(0)],
    "QUARTER(date)": ["The quarter, 1 to 4.", plain((d) => (isBlank(d) ? BLANK : Math.ceil(parts(mustBeDate(d))[1] / 3)))],
    "MONTH(date)": ["The month, 1 to 12.", datePart(1)],
    "DAY(date)": ["The day of the month.", datePart(2)],
    "WEEKDAY(date, [type])": ["The day of the week. Type 2 counts Monday as 1.", plain((d, type = 1) => { if (isBlank(d)) return BLANK; const sunday0 = weekday(mustBeDate(d)); return type === 1 ? sunday0 + 1 : (sunday0 + 6) % 7 + (type === 2 ? 1 : 0); })],
    "EOMONTH(date, months)": ["The last day of the month, n months away.", plain((d, n) => (isBlank(d) ? BLANK : period(mustBeDate(d), "MONTH", toNum(n))[1]))],
    "DATEDIFF(start, end, interval)": ["Number of day, month, quarter or year boundaries between two dates.", plain((a, b, u) => {
      if (isBlank(a) || isBlank(b)) return BLANK;
      if (unitOf(u) === "DAY") return daysBetween(mustBeDate(a), mustBeDate(b));
      const at = ([y, m]) => (u === "YEAR" ? y : u === "QUARTER" ? y * 4 + Math.ceil(m / 3) : y * 12 + m);
      return at(parts(b)) - at(parts(a));
    })],
  },
};
function mustBeDate(d) { if (isDate(d)) return d; throw new DaxError(`"${d}" is not a date.`); }
function datePart(k) { return plain((d) => (isBlank(d) ? BLANK : parts(mustBeDate(d))[k])); }

export const FUNCTIONS = Object.fromEntries(Object.entries(GROUPS).flatMap(([group, fns]) => Object.entries(fns).map(([signature, [help, run]]) => {
  const [, name, list] = signature.match(/^([\w.]+)\((.*)\)$/);
  const params = list ? list.split(", ") : [];
  const min = params.filter((p) => !/^\[|^\.\.\.$/.test(p)).length;
  return [name, { name, signature, group, help, run, params, min, max: params.at(-1) === "..." ? Infinity : params.length }];
})));
