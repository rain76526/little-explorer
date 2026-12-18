'use strict';
// In-memory storage adapter for tests, with failure injection.
function createMemoryAdapter(initial) {
  var data = Object.assign({}, initial || {});
  var fail = { get: false, set: false, remove: false, keys: false, setKeys: null };
  return {
    data: data,
    fail: fail,
    get: function (k) {
      if (fail.get) throw new Error('get denied');
      return Object.prototype.hasOwnProperty.call(data, k) ? data[k] : null;
    },
    set: function (k, v) {
      if (fail.set || (fail.setKeys && fail.setKeys.indexOf(k) !== -1)) throw new Error('quota');
      data[k] = String(v);
    },
    remove: function (k) { if (fail.remove) throw new Error('remove denied'); delete data[k]; },
    keys: function () { if (fail.keys) throw new Error('keys denied'); return Object.keys(data); }
  };
}
module.exports = { createMemoryAdapter: createMemoryAdapter };
