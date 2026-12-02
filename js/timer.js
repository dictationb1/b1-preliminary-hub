/* Countdown timer engine with checkpoint callbacks.
   B1.Timer({ seconds, onTick(secLeft), onCheckpoint(cp, status), onEnd() }) */
(function () {
  "use strict";

  function Timer(opts) {
    this.total = opts.seconds || 0;
    this.seconds = this.total;
    this.running = false;
    this._int = null;
    this._fired = {};
    this.checkpoints = opts.checkpoints || [];   // [{ atMin, label, expected }]
    this.onTick = opts.onTick || function () {};
    this.onCheckpoint = opts.onCheckpoint || function () {};
    this.onEnd = opts.onEnd || function () {};
  }

  Timer.prototype.start = function () {
    if (this.running) return;
    this.running = true;
    var self = this;
    this._int = setInterval(function () {
      self.seconds--;
      self._check();
      self.onTick(self.seconds);
      if (self.seconds <= 0) {
        self.stop();
        self.onEnd();
      }
    }, 1000);
    this.onTick(this.seconds);
  };

  Timer.prototype.pause = function () {
    if (!this.running) return;
    this.running = false;
    clearInterval(this._int);
  };

  Timer.prototype.reset = function () {
    this.pause();
    this.seconds = this.total;
    this._fired = {};
    this.onTick(this.seconds);
  };

  Timer.prototype.stop = function () {
    this.running = false;
    clearInterval(this._int);
  };

  Timer.prototype._check = function () {
    var elapsed = this.total - this.seconds;
    var self = this;
    this.checkpoints.forEach(function (cp, i) {
      var atSec = cp.atMin * 60;
      if (elapsed >= atSec && !self._fired[i]) {
        self._fired[i] = true;
        self.onCheckpoint(cp, i);
      }
    });
  };

  Timer.prototype.fmt = function (s) {
    s = Math.max(0, s);
    var m = Math.floor(s / 60), r = s % 60;
    return (m < 10 ? "0" + m : m) + ":" + (r < 10 ? "0" + r : r);
  };

  window.B1 = window.B1 || {};
  window.B1.Timer = Timer;
})();
