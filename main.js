/*
 * Floating Audio Player for Obsidian
 * - 읽기모드에서 스크롤해도 오디오 재생이 끊기지 않는 floating player
 * - Desktop: 콘텐츠 영역 너비 bar / Mobile: pill ↔ 확장 카드
 * - 타임스탬프 링크 클릭 시 오디오 seek 연동
 */

const { Plugin, setIcon, Platform } = require("obsidian");

class FloatingAudioPlayer extends Plugin {
  async onload() {
    this.floatingEl = null;
    this.floatingAudio = null;
    this.currentSrc = null;

    this.playHandler = (e) => {
      if (e.target.tagName === "AUDIO") this.onAudioPlay(e.target);
    };
    this.clickHandler = (e) => this.onTimestampClick(e);

    document.addEventListener("play", this.playHandler, true);
    document.addEventListener("click", this.clickHandler, true);

    this.createFloatingPlayer();

    this.registerEvent(
      this.app.workspace.on("active-leaf-change", () => this.updatePosition())
    );
    this.registerEvent(
      this.app.workspace.on("layout-change", () => this.updatePosition())
    );
    this._onResize = () => this.updatePosition();
    window.addEventListener("resize", this._onResize);

    // Mobile: tap outside expanded card → collapse
    if (Platform.isMobile) {
      this._outsideHandler = (e) => {
        if (
          this.floatingEl.classList.contains("fap-expanded") &&
          !this.floatingEl.contains(e.target)
        ) {
          this.collapseMobile();
        }
      };
      document.addEventListener("click", this._outsideHandler);
    }
  }

  createFloatingPlayer() {
    const el = document.createElement("div");
    el.className = "floating-audio-player";
    if (Platform.isMobile) el.classList.add("fap-collapsed");
    this.floatingEl = el;

    // Back 10s
    this.backBtn = this._iconBtn("skip-back", "fap-back", () => {
      this.floatingAudio.currentTime = Math.max(0, this.floatingAudio.currentTime - 10);
    });

    // Play / Pause
    this.playPauseBtn = this._iconBtn("pause", "fap-playpause", () => {
      if (this.floatingAudio.paused) this.floatingAudio.play();
      else this.floatingAudio.pause();
    });

    // Forward 10s
    this.fwdBtn = this._iconBtn("skip-forward", "fap-fwd", () => {
      this.floatingAudio.currentTime = Math.min(
        this.floatingAudio.duration || 0,
        this.floatingAudio.currentTime + 10
      );
    });

    // Progress bar
    this.progressContainer = document.createElement("div");
    this.progressContainer.className = "fap-progress";
    this.progressBar = document.createElement("div");
    this.progressBar.className = "fap-progress-fill";
    this.progressContainer.appendChild(this.progressBar);
    this._setupSeek();

    // Time display: <span.fap-time> <span.fap-current/> <span.fap-duration/> </span>
    this.timeDisplay = document.createElement("span");
    this.timeDisplay.className = "fap-time";
    this.currentTimeSpan = document.createElement("span");
    this.currentTimeSpan.className = "fap-current";
    this.currentTimeSpan.textContent = "0:00";
    this.durationSpan = document.createElement("span");
    this.durationSpan.className = "fap-duration";
    this.durationSpan.textContent = " / 0:00";
    this.timeDisplay.appendChild(this.currentTimeSpan);
    this.timeDisplay.appendChild(this.durationSpan);

    // Minimize (mobile only — chevron down)
    this.minimizeBtn = this._iconBtn("chevron-down", "fap-minimize", () => {
      this.collapseMobile();
    });

    // Close
    this.closeBtn = this._iconBtn("x", "fap-close", () => this.hidePlayer());

    // Hidden audio
    this.floatingAudio = document.createElement("audio");
    this.floatingAudio.style.display = "none";

    // Assemble
    el.appendChild(this.backBtn);
    el.appendChild(this.playPauseBtn);
    el.appendChild(this.fwdBtn);
    el.appendChild(this.progressContainer);
    el.appendChild(this.timeDisplay);
    el.appendChild(this.minimizeBtn);
    el.appendChild(this.closeBtn);
    el.appendChild(this.floatingAudio);
    document.body.appendChild(el);

    // Mobile: tap pill body (not buttons) → expand
    if (Platform.isMobile) {
      el.addEventListener("click", (e) => {
        if (
          el.classList.contains("fap-collapsed") &&
          !e.target.closest("button")
        ) {
          this.expandMobile();
        }
      });
    }

    // Audio events
    this.floatingAudio.addEventListener("timeupdate", () => this.updateProgress());
    this.floatingAudio.addEventListener("play", () => {
      setIcon(this.playPauseBtn, "pause");
    });
    this.floatingAudio.addEventListener("pause", () => {
      setIcon(this.playPauseBtn, "play");
    });
    this.floatingAudio.addEventListener("ended", () => this.hidePlayer());
  }

  _iconBtn(iconId, className, onClick) {
    const btn = document.createElement("button");
    btn.className = className;
    setIcon(btn, iconId);
    btn.addEventListener("click", onClick);
    return btn;
  }

  _setupSeek() {
    const seek = (clientX) => {
      // Don't seek in collapsed mobile (tap expands instead)
      if (Platform.isMobile && this.floatingEl.classList.contains("fap-collapsed")) return;
      const rect = this.progressContainer.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
      if (this.floatingAudio.duration) {
        this.floatingAudio.currentTime = ratio * this.floatingAudio.duration;
      }
    };

    // Mouse drag
    let dragging = false;
    this.progressContainer.addEventListener("mousedown", (e) => {
      if (Platform.isMobile && this.floatingEl.classList.contains("fap-collapsed")) return;
      dragging = true;
      seek(e.clientX);
      e.preventDefault();
    });
    this._onMouseMove = (e) => { if (dragging) seek(e.clientX); };
    this._onMouseUp = () => { dragging = false; };
    document.addEventListener("mousemove", this._onMouseMove);
    document.addEventListener("mouseup", this._onMouseUp);

    // Touch drag
    let touching = false;
    this.progressContainer.addEventListener("touchstart", (e) => {
      if (Platform.isMobile && this.floatingEl.classList.contains("fap-collapsed")) return;
      touching = true;
      seek(e.touches[0].clientX);
    }, { passive: true });
    this._onTouchMove = (e) => { if (touching) seek(e.touches[0].clientX); };
    this._onTouchEnd = () => { touching = false; };
    document.addEventListener("touchmove", this._onTouchMove, { passive: true });
    document.addEventListener("touchend", this._onTouchEnd);
  }

  // ─── Mobile expand / collapse ───

  expandMobile() {
    this.floatingEl.classList.remove("fap-collapsed");
    this.floatingEl.classList.add("fap-expanded");
    this._setMobilePosition();
  }

  collapseMobile() {
    this.floatingEl.classList.remove("fap-expanded");
    this.floatingEl.classList.add("fap-collapsed");
    this._setMobilePosition();
  }

  /** Position below header, with Dynamic Island safe minimum */
  _setMobilePosition() {
    const header = document.querySelector(".workspace-leaf.mod-active .view-header");
    const safeTop = parseInt(getComputedStyle(document.documentElement).getPropertyValue("--safe-area-top-height")) || 64;

    let base;
    if (header) {
      base = Math.max(header.getBoundingClientRect().bottom, safeTop);
    } else {
      base = safeTop;
    }

    this.floatingEl.style.top = (base + 6) + "px";
  }

  // ─── Desktop position ───

  updatePosition() {
    if (!this.floatingEl || !this.floatingEl.classList.contains("fap-visible")) return;

    if (Platform.isMobile) {
      this._setMobilePosition();
      return;
    }

    const contentEl = document.querySelector(
      ".workspace-leaf.mod-active .view-content"
    );
    if (contentEl) {
      const rect = contentEl.getBoundingClientRect();
      this.floatingEl.style.left = rect.left + "px";
      this.floatingEl.style.width = rect.width + "px";
    } else {
      this.floatingEl.style.left = "0";
      this.floatingEl.style.width = "100%";
    }
  }

  // ─── Time / progress ───

  formatTime(seconds) {
    if (!seconds || !isFinite(seconds)) return "0:00";
    const h = Math.floor(seconds / 3600);
    const m = Math.floor((seconds % 3600) / 60);
    const s = Math.floor(seconds % 60);
    if (h > 0) return `${h}:${m.toString().padStart(2, "0")}:${s.toString().padStart(2, "0")}`;
    return `${m}:${s.toString().padStart(2, "0")}`;
  }

  updateProgress() {
    const current = this.floatingAudio.currentTime;
    const duration = this.floatingAudio.duration;
    if (duration && isFinite(duration)) {
      this.progressBar.style.width = ((current / duration) * 100) + "%";
      this.currentTimeSpan.textContent = this.formatTime(current);
      this.durationSpan.textContent = " / " + this.formatTime(duration);
    }
  }

  // ─── Audio source detection ───

  _getAudioSrcFromNote() {
    const contentEl = document.querySelector(
      ".workspace-leaf.mod-active .view-content"
    );
    if (!contentEl) return null;
    const audio = contentEl.querySelector("audio");
    if (!audio) return null;
    const source = audio.querySelector("source");
    return source ? source.src : audio.src;
  }

  // ─── Timestamp link → seek ───

  onTimestampClick(e) {
    const link = e.target.closest("a.internal-link");
    if (!link) return;

    const href = link.getAttribute("data-href") || link.getAttribute("href") || "";
    const match = href.match(/#(\d{1,2}:\d{2}:\d{2})/);
    if (!match) return;

    const timeParts = match[1].split(":").map(Number);
    let seekTime = 0;
    if (timeParts.length === 3) seekTime = timeParts[0] * 3600 + timeParts[1] * 60 + timeParts[2];
    else if (timeParts.length === 2) seekTime = timeParts[0] * 60 + timeParts[1];

    // Already loaded → seek only
    if (this.currentSrc && this.floatingAudio.src) {
      e.preventDefault();
      e.stopPropagation();
      this.floatingAudio.currentTime = seekTime;
      if (this.floatingAudio.paused) this.floatingAudio.play();
      return;
    }

    // Not loaded → find audio in note, load, seek
    const src = this._getAudioSrcFromNote();
    if (src) {
      e.preventDefault();
      e.stopPropagation();
      this.currentSrc = src;
      this.floatingAudio.src = src;
      this.floatingAudio.currentTime = seekTime;
      this.floatingAudio.play();
      this.showPlayer();
    }
  }

  // ─── Audio play intercept ───

  onAudioPlay(originalAudio) {
    if (originalAudio === this.floatingAudio) return;

    const src = originalAudio.querySelector("source")
      ? originalAudio.querySelector("source").src
      : originalAudio.src;
    if (!src) return;
    if (this.currentSrc === src && !this.floatingAudio.paused) return;

    const currentTime = originalAudio.currentTime;
    const playbackRate = originalAudio.playbackRate;
    originalAudio.pause();

    this.currentSrc = src;
    this.floatingAudio.src = src;
    this.floatingAudio.currentTime = currentTime;
    this.floatingAudio.playbackRate = playbackRate;
    this.floatingAudio.play();
    this.showPlayer();
  }

  // ─── Show / Hide ───

  showPlayer() {
    this.floatingEl.classList.add("fap-visible");
    if (Platform.isMobile) {
      // Delay to ensure header layout is complete
      requestAnimationFrame(() => this._setMobilePosition());
    } else {
      this.updatePosition();
    }
  }

  hidePlayer() {
    this.floatingAudio.pause();
    this.floatingAudio.src = "";
    this.currentSrc = null;
    this.progressBar.style.width = "0%";
    this.currentTimeSpan.textContent = "0:00";
    this.durationSpan.textContent = " / 0:00";
    this.floatingEl.classList.remove("fap-visible");
    if (Platform.isMobile) {
      this.floatingEl.classList.remove("fap-expanded");
      this.floatingEl.classList.add("fap-collapsed");
    }
  }

  onunload() {
    document.removeEventListener("play", this.playHandler, true);
    document.removeEventListener("click", this.clickHandler, true);
    if (this._outsideHandler) document.removeEventListener("click", this._outsideHandler);
    document.removeEventListener("mousemove", this._onMouseMove);
    document.removeEventListener("mouseup", this._onMouseUp);
    document.removeEventListener("touchmove", this._onTouchMove);
    document.removeEventListener("touchend", this._onTouchEnd);
    window.removeEventListener("resize", this._onResize);
    if (this.floatingEl) this.floatingEl.remove();
  }
}

module.exports = FloatingAudioPlayer;
