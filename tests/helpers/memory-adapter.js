'use strict';
// In-memory storage adapter for tests, with failure injection.
function createMemoryAdapter(initial) {
  var data = Object.assign({}, initial || {});
  var fail = { get: false, set: false, remove: false, keys: false, setKeys: null, setError: null, getKeys: null, corruptAfterSet: null, corruptTimes: Infinity, afterGet: null, getThrowOnce: null };
  var log = [];
  return {
    data: data,
    fail: fail,
    log: log,
    get: function (k) {
      log.push(['get', k]);
      if (fail.get || (fail.getKeys && fail.getKeys.indexOf(k) !== -1)) throw new Error('get denied');
      if (fail.getThrowOnce === k) { fail.getThrowOnce = null; throw new Error('get denied once'); }
      var value = Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null;
      if (fail.afterGet) { var h = fail.afterGet; fail.afterGet = null; h(k, data); } // another tab writes right after this read
      return value;
    },
    set: function (k, v) {
      log.push(['set', k]);
      if (fail.set || (fail.setKeys && fail.setKeys.indexOf(k) !== -1)) throw fail.setError || new Error('quota');
      var corrupt = fail.corruptAfterSet && fail.corruptAfterSet.indexOf(k) !== -1 && fail.corruptTimes > 0;
      if (corrupt) fail.corruptTimes -= 1;
      data[k] = corrupt ? String(v).slice(0, -1) : String(v);
    },
    remove: function (k) { log.push(['remove', k]); if (fail.remove) throw new Error('remove denied'); delete data[k]; },
    keys: function () { log.push(['keys']); if (fail.keys) throw new Error('keys denied'); return Object.keys(data); }
  };
}
module.exports = { createMemoryAdapter: createMemoryAdapter };
