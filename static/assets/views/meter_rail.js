window.MeterRail = {
  props: {
    power: { type: Array, default: () => [] },
    onAir: { type: Array, default: () => [] },
    scrap: { type: Array, default: () => [] },
    scrapBoard: { type: Object, default: null },
    busy: { type: Boolean, default: false },
  },
  emits: ["clear-scrap"],
  computed: {
    aired() {
      const seen = new Set();
      const rows = [];
      for (const slot of this.onAir) {
        const key = (slot.pi_hex || "") + ":" + slot.id;
        if (seen.has(key)) continue;
        seen.add(key);
        rows.push(slot);
      }
      return rows.slice(0, 40);
    },
    lamp() {
      return this.scrapBoard ? this.scrapBoard.lamp : "red";
    },
    leaks() {
      return (this.scrapBoard && this.scrapBoard.air_leaks) || [];
    },
    clearedRows() {
      return (this.scrapBoard && this.scrapBoard.cleared) || [];
    },
  },
  methods: {
    width(needle) {
      const ratio = Number(needle.ratio) || 0;
      return Math.max(4, Math.min(100, Math.round(ratio * 100))) + "%";
    },
    music(slot) {
      if (slot.music === 1) return "音乐";
      if (slot.music === 0) return "语音";
      return "";
    },
  },
  template: `
    <aside class="rail stack-rail">
      <section class="rail-block">
        <header class="rail-head"><p class="eyebrow">右轨</p><h2>发射功率针</h2></header>
        <div class="rail-scroll">
          <article v-for="needle in power" :key="needle.site_code" class="needle" :class="{ hot: needle.over }">
            <header>
              <strong>{{ needle.site_name }}</strong>
              <span>{{ needle.alarm }}</span>
            </header>
            <div class="sub">{{ needle.needle_w }} / {{ needle.licensed_w }} 瓦 · 驻波 {{ needle.vswr }}</div>
            <div class="well"><span :style="{ width: width(needle) }"></span></div>
          </article>
          <p v-if="!power.length" class="empty">功率板还没有针位</p>
        </div>
      </section>
      <section class="rail-block">
        <header class="rail-head"><h2>在播册</h2></header>
        <div class="rail-scroll book-grid">
          <article v-for="slot in aired" :key="slot.id" class="slot-card">
            <strong>{{ slot.call_name || slot.pi_hex }} · {{ slot.group_code }}</strong>
            <span class="sub">{{ slot.encoder_lane }} · {{ slot.pty_name }} {{ music(slot) }}</span>
            <span class="ps" v-if="slot.ps_assembled">节目名 {{ slot.ps_assembled }}</span>
            <span class="ps" v-else-if="slot.segment_text">{{ slot.segment_text }}</span>
            <div class="freq" v-if="slot.af_plan && slot.af_plan.length">
              <i v-for="mhz in slot.af_plan" :key="mhz">{{ Number(mhz).toFixed(1) }}</i>
            </div>
          </article>
          <p v-if="!aired.length" class="empty">正式播出册还是空的</p>
        </div>
      </section>
      <section class="rail-block">
        <header class="rail-head scrap-head">
          <h2>废组匣</h2>
          <span class="lamp" :class="lamp" role="status" :aria-label="'清零灯 ' + (lamp === 'green' ? '绿' : '红')">
            <i></i>清零灯 · {{ lamp === "green" ? "绿" : "红" }}
          </span>
        </header>
        <div class="rail-scroll">
          <p v-if="leaks.length" class="mix-alarm">
            两册串混：{{ leaks.map((row) => row.reel_no || ('带轴 ' + row.reel_id)).join('、') }}
            的废票同时占着播出槽，清零灯禁止变绿
          </p>
          <article v-for="ticket in scrap" :key="ticket.id" class="scrap-card" :class="{ mixed: leaks.some((row) => row.reel_id === ticket.reel_id) }">
            <strong>{{ ticket.reel_no || ('带轴 ' + ticket.reel_id) }}</strong>
            <span class="ps">{{ ticket.reason_text }}</span>
          </article>
          <p v-if="!scrap.length" class="empty">废组匣待清区是空的</p>
          <div class="clear-row">
            <button class="ghost" type="button" :disabled="busy || !scrap.length" @click="$emit('clear-scrap')">
              盖戳清匣（留痕，不碰播出册）
            </button>
            <span class="sub">待清 {{ scrapBoard ? scrapBoard.pending_count : scrap.length }} · 已留痕 {{ clearedRows.length }}</span>
          </div>
          <div v-if="clearedRows.length" class="cleared-log">
            <p class="eyebrow">清匣留痕</p>
            <article v-for="ticket in clearedRows.slice(0, 6)" :key="'c' + ticket.id" class="scrap-card cleared">
              <strong>{{ ticket.reel_no || ('带轴 ' + ticket.reel_id) }}</strong>
              <span class="ps">{{ ticket.reason_code }} · {{ ticket.piled_at.replace('T', ' ').replace('+00:00', '') }}</span>
            </article>
          </div>
        </div>
      </section>
    </aside>
  `,
};
