(() => {
  "use strict";

  // Helpers
  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

  function clamp(n, a, b){ return Math.max(a, Math.min(b, n)); }

  class MathApp {
    constructor() {
      this.el = {
        content: $("#content"),
        footer: $("#footer"),
        score: $("#score"),
        streak: $("#streak"),
        levelName: $("#levelName"),
        progressFill: $("#progressFill"),
        progressBar: $(".progress-bar"),
        toast: $("#toast"),
        confetti: $("#confetti-layer"),
        btnHome: $("#btn-home"),
        btnHint: $("#btn-hint"),
        btnSolution: $("#btn-solution"),
        btnSound: $("#btn-sound"),
      };

      this.state = {
        score: 0,
        streak: 0,
        sound: true,
        // Para pistas/solución
        tries: 0,
        hintIndex: 0,
        currentGame: "menu",
        currentProblem: null,
        // “Progreso” simple por puntos
        level: 0, // 0..4
      };

      this.prices = {
        "Leche": 0.6,
        "Huevos": 0.6,
        "Aceite": 2,
        "Tomates": 0.5,
        "Pan": 0.6,
        "Pizza": 6,
        "Manzanas": 0.5,
        "Refresco": 2,
        "Galletas": 1.5,
        "Helado": 1,
        "Chocolate": 1,
        "Natillas": 1
      };

      this.levels = [
        { name: "Explorador", min: 0 },
        { name: "Aventurero", min: 50 },
        { name: "Genio", min: 120 },
        { name: "Pro", min: 220 },
        { name: "Leyenda", min: 400 },
      ];

      this.bindUI();
      this.renderMenu();
      this.refreshHUD();
    }

    bindUI(){
      this.el.btnHome.addEventListener("click", () => this.renderMenu());
      this.el.btnHint.addEventListener("click", () => this.showHint());
      this.el.btnSolution.addEventListener("click", () => this.showSolution());
      this.el.btnSound.addEventListener("click", () => this.toggleSound());
    }

    toggleSound(){
      this.state.sound = !this.state.sound;
      this.el.btnSound.setAttribute("aria-pressed", String(this.state.sound));
      this.el.btnSound.innerHTML = this.state.sound
        ? `<i class="fa-solid fa-volume-high"></i><span>Sonido</span>`
        : `<i class="fa-solid fa-volume-xmark"></i><span>Silencio</span>`;
      this.toast(this.state.sound ? "🔊 Sonido activado" : "🔇 Sonido apagado");
    }

    beep(type="good"){
      if(!this.state.sound) return;
      try{
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const o = ctx.createOscillator();
        const g = ctx.createGain();
        o.type = "sine";
        o.frequency.value = type === "good" ? 740 : 220;
        g.gain.value = 0.06;
        o.connect(g); g.connect(ctx.destination);
        o.start();
        setTimeout(() => { o.stop(); ctx.close(); }, 120);
      }catch(_e){}
    }

    toast(msg){
      this.el.toast.textContent = msg;
      this.el.toast.classList.remove("hidden");
      clearTimeout(this._toastTimer);
      this._toastTimer = setTimeout(() => this.el.toast.classList.add("hidden"), 1200);
    }

    setFooterVisible(visible){
      this.el.footer.classList.toggle("hidden", !visible);
    }

    resetHelp(){
      this.state.tries = 0;
      this.state.hintIndex = 0;
      // botón solución solo útil tras fallos
      this.el.btnSolution.disabled = true;
      this.el.btnSolution.style.opacity = "0.65";
    }

    bumpTries(){
      this.state.tries += 1;
      if(this.state.tries >= 2){
        this.el.btnSolution.disabled = false;
        this.el.btnSolution.style.opacity = "1";
      }
    }

    // HUD
    refreshHUD(){
      this.el.score.textContent = this.state.score;
      this.el.streak.textContent = this.state.streak;

      // Nivel por score
      let lvl = 0;
      for(let i=0;i<this.levels.length;i++){
        if(this.state.score >= this.levels[i].min) lvl = i;
      }
      this.state.level = lvl;
      this.el.levelName.textContent = this.levels[lvl].name;

      // Progreso dentro del nivel actual
      const curMin = this.levels[lvl].min;
      const nextMin = this.levels[Math.min(lvl+1, this.levels.length-1)].min;
      const denom = Math.max(1, nextMin - curMin);
      const pct = lvl === this.levels.length-1
        ? 100
        : clamp(((this.state.score - curMin) / denom) * 100, 0, 100);

      this.el.progressFill.style.width = `${pct}%`;
      this.el.progressBar.setAttribute("aria-valuenow", String(Math.round(pct)));
    }

    addScore(points){
      this.state.score += points;
      this.state.streak += 1;
      this.refreshHUD();
      this.confetti();
      this.beep("good");
    }

    miss(){
      this.state.streak = 0;
      this.refreshHUD();
      this.beep("bad");
    }

    confetti(){
      const colors = ["#ef4444","#3b82f6","#22c55e","#eab308","#a855f7","#f97316"];
      const n = 46;
      const layer = this.el.confetti;

      for(let i=0;i<n;i++){
        const c = document.createElement("div");
        c.className = "confetti";
        c.style.left = (Math.random() * 100) + "vw";
        c.style.top = (-10 - Math.random()*40) + "px";
        c.style.background = colors[Math.floor(Math.random()*colors.length)];
        c.style.animationDuration = (2.2 + Math.random()*1.2) + "s";
        c.style.transform = `rotate(${Math.random()*180}deg)`;
        layer.appendChild(c);
        setTimeout(() => c.remove(), 3500);
      }
    }

    // MENU
    renderMenu(){
      this.state.currentGame = "menu";
      this.state.currentProblem = null;
      this.setFooterVisible(false);

      this.el.content.innerHTML = `
        <div class="max-w-4xl mx-auto">
          <div class="mascot mb-4">
            <div class="face">🦊</div>
            <div class="bubble">
              ¡Hola! Soy <strong>Rayo</strong>. Elige una misión y te daré pistas si las necesitas.
              <small>Tip: si fallas 2 veces, se activa “Ver solución”.</small>
            </div>
          </div>

          <div class="text-center mb-6">
            <h2 class="font-header text-3xl md:text-4xl font-extrabold text-slate-800">Elige tu misión</h2>
            <p class="text-slate-700 font-bold opacity-90 mt-2">Rápido, divertido y con pistas paso a paso.</p>
          </div>

          <div class="menu-grid">
            ${this.menuCard({
              id:"super",
              icon:"fa-solid fa-cart-shopping",
              iconBg:"background: rgba(34,197,94,.18); border:1px solid rgba(34,197,94,.25);",
              title:"El Supermercado",
              desc:"Decimales · sumar y multiplicar",
              badge:"🛒 10 pts"
            })}
            ${this.menuCard({
              id:"deco",
              icon:"fa-solid fa-cubes",
              iconBg:"background: rgba(124,58,237,.16); border:1px solid rgba(124,58,237,.22);",
              title:"Detective de Números",
              desc:"DM, UM, C, D, U",
              badge:"🔎 15 pts"
            })}
            ${this.menuCard({
              id:"code",
              icon:"fa-solid fa-user-secret",
              iconBg:"background: rgba(239,68,68,.14); border:1px solid rgba(239,68,68,.22);",
              title:"Código Secreto",
              desc:"Operaciones combinadas",
              badge:"🕵️ 20 pts"
            })}
            ${this.menuCard({
              id:"geo",
              icon:"fa-solid fa-shapes",
              iconBg:"background: rgba(249,115,22,.16); border:1px solid rgba(249,115,22,.25);",
              title:"Geometría Veloz",
              desc:"Perímetro y lados",
              badge:"📐 10 pts"
            })}
          </div>

          <div class="mt-6 flex flex-wrap gap-2 justify-center">
            <span class="badge"><i class="fa-solid fa-star"></i> Gana puntos</span>
            <span class="badge"><i class="fa-solid fa-lightbulb"></i> Usa pistas</span>
            <span class="badge"><i class="fa-solid fa-fire"></i> Mantén racha</span>
          </div>
        </div>
      `;

      // listeners cards
      $$(".card[data-id]", this.el.content).forEach(card => {
        card.addEventListener("click", () => {
          const id = card.getAttribute("data-id");
          if(id === "super") this.startSupermarket();
          if(id === "deco") this.startDecomposition();
          if(id === "code") this.startSecretCode();
          if(id === "geo") this.startGeometry();
        });
      });
    }

    menuCard({id, icon, iconBg, title, desc, badge}){
      return `
        <div class="card" data-id="${id}">
          <div class="flex items-center gap-4">
            <div class="card-icon" style="${iconBg}">
              <i class="${icon}"></i>
            </div>
            <div class="flex-1">
              <div class="flex items-center justify-between gap-2">
                <div class="card-title">${title}</div>
                <span class="badge">${badge}</span>
              </div>
              <div class="card-desc mt-1">${desc}</div>
            </div>
          </div>
        </div>
      `;
    }

    // PISTAS / SOLUCIÓN (según juego)
    showHint(){
      const g = this.state.currentGame;
      if(g === "menu") return this.toast("Elige una misión primero 🙂");

      const hints = this.getHintsForCurrent();
      if(!hints || hints.length === 0) return this.toast("Aquí no hay pistas 😅");

      const i = clamp(this.state.hintIndex, 0, hints.length-1);
      this.toast("💡 " + hints[i]);
      this.state.hintIndex = Math.min(this.state.hintIndex + 1, hints.length - 1);
    }

    showSolution(){
      if(this.state.currentGame === "menu") return;

      // solo si ya se habilitó
      if(this.el.btnSolution.disabled) return this.toast("Primero intenta un par de veces 🙂");

      const sol = this.getSolutionForCurrent();
      if(!sol) return;
      this.toast("👀 " + sol);
    }

    getHintsForCurrent(){
      const p = this.state.currentProblem;
      if(!p) return [];

      if(p.type === "super"){
        return [
          "Multiplica: cantidad × precio de cada producto.",
          "Suma los 3 subtotales.",
          "Escribe el total con 2 decimales (ej: 3.20)."
        ];
      }
      if(p.type === "deco"){
        return [
          "Lee el número de izquierda a derecha (DM, UM, C, D, U).",
          "Cada casilla lleva SOLO un dígito.",
          "Fíjate en los 5 dígitos sin puntos ni comas."
        ];
      }
      if(p.type === "code"){
        return [
          "Primero resuelve paréntesis (si hay).",
          "Luego multiplicaciones y divisiones.",
          "Al final sumas y restas."
        ];
      }
      if(p.type === "geo"){
        return [
          `Perímetro = ${p.sides} lados × lado.`,
          `Entonces: lado = perímetro ÷ ${p.sides}.`,
          "Haz la división con calma 🙂"
        ];
      }
      return [];
    }

    getSolutionForCurrent(){
      const p = this.state.currentProblem;
      if(!p) return null;

      if(p.type === "super"){
        const lines = p.basket.map(b => `${b.qty}×${b.price}=${(b.qty*b.price).toFixed(2)}€`).join(" · ");
        return `Subtotales: ${lines}. Total: ${p.total.toFixed(2)}€`;
      }
      if(p.type === "deco"){
        return `Los dígitos son: ${p.digits.join(" ")} (DM UM C D U)`;
      }
      if(p.type === "code"){
        return `Resultado: ${p.answer}`;
      }
      if(p.type === "geo"){
        return `Si perímetro=${p.perimeter} y lados=${p.sides}, entonces lado=${p.sideLength}`;
      }
      return null;
    }

    // --- GAME 1: SUPERMERCADO ---
    startSupermarket(){
      this.state.currentGame = "super";
      this.setFooterVisible(true);
      this.resetHelp();

      const items = Object.keys(this.prices);
      const basket = [];
      let total = 0;

      // 3 items
      while(basket.length < 3){
        const name = items[Math.floor(Math.random()*items.length)];
        const qty = Math.floor(Math.random()*3) + 1;
        basket.push({ name, qty, price: this.prices[name] });
        total += qty * this.prices[name];
      }

      total = Math.round(total * 100) / 100;

      this.state.currentProblem = { type:"super", basket, total };

      const basketHtml = basket.map(b => `
        <div class="flex items-center justify-between gap-3 bg-white/70 border border-emerald-200 rounded-2xl p-3">
          <div class="font-extrabold">
            <span class="text-emerald-700">${b.qty}×</span> ${b.name}
          </div>
          <div class="font-bold opacity-80">${b.price}€ c/u</div>
        </div>
      `).join("");

      this.el.content.innerHTML = `
        <div class="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div class="panel">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="font-header text-3xl font-extrabold text-emerald-700">🛒 Caja Registradora</h2>
              <span class="badge">+10 pts</span>
            </div>

            <div class="mascot mb-4">
              <div class="face">🦊</div>
              <div class="bubble">
                ¡Vamos a cobrar! Haz <strong>subtotales</strong> y luego suma.
                <small>Si te atascas, pulsa “Pista”.</small>
              </div>
            </div>

            <div class="grid gap-2">
              ${basketHtml}
            </div>

            <div class="mt-3 text-sm font-bold opacity-80">
              Consejo: escribe el total con <strong>dos decimales</strong> (ej. 4.20).
            </div>
          </div>

          <div class="panel">
            <div class="text-center">
              <div class="text-lg font-extrabold mb-2">¿Cuánto debe pagar?</div>

              <div class="flex items-center justify-center gap-2 mb-4">
                <span class="text-3xl font-extrabold">€</span>
                <input id="superAnswer" class="kid-input" type="number" step="0.01" inputmode="decimal" placeholder="0.00" />
              </div>

              <button id="superCheck" class="btn w-full justify-center" type="button">
                <i class="fa-solid fa-cash-register"></i>
                <span>¡Cobrar!</span>
              </button>

              <div id="superFeedback" class="feedback mt-4"></div>
            </div>
          </div>
        </div>
      `;

      $("#superCheck").addEventListener("click", () => this.checkSupermarket());
      $("#superAnswer").addEventListener("keydown", (e) => {
        if(e.key === "Enter") this.checkSupermarket();
      });
      $("#superAnswer").focus();
    }

    checkSupermarket(){
      const p = this.state.currentProblem;
      const input = $("#superAnswer");
      const fb = $("#superFeedback");
      const val = parseFloat(input.value);

      if(Number.isNaN(val)){
        fb.textContent = "Escribe un número 🙂";
        fb.className = "feedback bad";
        input.classList.add("shake");
        setTimeout(()=>input.classList.remove("shake"), 250);
        return;
      }

      const ok = Math.abs(val - p.total) < 0.01;

      if(ok){
        fb.textContent = "¡Perfecto! 💥 Total correcto.";
        fb.className = "feedback good";
        this.addScore(10);
        setTimeout(() => this.startSupermarket(), 1200);
      } else {
        fb.textContent = "Casi… revisa subtotales y suma final.";
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();
        input.classList.add("shake");
        setTimeout(()=>input.classList.remove("shake"), 250);
      }
    }

    // --- GAME 2: DESCOMPOSICIÓN ---
    startDecomposition(){
      this.state.currentGame = "deco";
      this.setFooterVisible(true);
      this.resetHelp();

      const num = Math.floor(Math.random()*90000) + 10000; // 5 dígitos
      const digits = String(num).split("").map(d => Number(d));

      this.state.currentProblem = { type:"deco", num, digits };

      this.el.content.innerHTML = `
        <div class="max-w-4xl mx-auto">
          <div class="panel">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="font-header text-3xl font-extrabold text-violet-700">🔍 Detective de Números</h2>
              <span class="badge">+15 pts</span>
            </div>

            <div class="mascot mb-4">
              <div class="face">🦊</div>
              <div class="bubble">
                Rellena cada casilla con <strong>un dígito</strong>.
                <small>Orden: DM · UM · C · D · U</small>
              </div>
            </div>

            <div class="text-center mb-4">
              <div class="inline-block px-6 py-4 rounded-[22px] border-2 border-violet-200 bg-white/80">
                <div class="text-5xl md:text-6xl font-extrabold tracking-widest">${num.toLocaleString("es-ES")}</div>
              </div>
            </div>

            <div class="grid grid-cols-5 gap-2 md:gap-4 mb-4">
              ${this.digitBox("DM","dm")}
              ${this.digitBox("UM","um")}
              ${this.digitBox("C","c")}
              ${this.digitBox("D","d")}
              ${this.digitBox("U","u")}
            </div>

            <div class="flex flex-col md:flex-row gap-3 items-center justify-center">
              <button id="decoCheck" class="btn w-full md:w-auto justify-center" type="button">
                <i class="fa-solid fa-magnifying-glass"></i>
                <span>Comprobar</span>
              </button>
              <div id="decoFeedback" class="feedback"></div>
            </div>
          </div>
        </div>
      `;

      const inputs = $$(".digit-input", this.el.content);

      // auto-avance
      inputs.forEach((inp, idx) => {
        inp.addEventListener("input", () => {
          inp.value = inp.value.replace(/[^\d]/g, "").slice(0,1);
          if(inp.value && inputs[idx+1]) inputs[idx+1].focus();
        });
        inp.addEventListener("keydown", (e) => {
          if(e.key === "Backspace" && !inp.value && inputs[idx-1]) inputs[idx-1].focus();
          if(e.key === "Enter") this.checkDecomposition();
        });
      });

      $("#decoCheck").addEventListener("click", () => this.checkDecomposition());
      inputs[0].focus();
    }

    digitBox(label, id){
      return `
        <div class="text-center">
          <div class="font-extrabold text-violet-700 mb-1">${label}</div>
          <input id="dig-${id}" class="digit-input" type="text" inputmode="numeric" pattern="\\d*" maxlength="1" />
        </div>
      `;
    }

    checkDecomposition(){
      const p = this.state.currentProblem;
      const fb = $("#decoFeedback");

      const dm = ($("#dig-dm").value || "");
      const um = ($("#dig-um").value || "");
      const c  = ($("#dig-c").value  || "");
      const d  = ($("#dig-d").value  || "");
      const u  = ($("#dig-u").value  || "");

      const userStr = `${dm}${um}${c}${d}${u}`;
      const correctStr = String(p.num);

      if(userStr.length < 5){
        fb.textContent = "Completa las 5 casillas 🙂";
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();
        return;
      }

      if(userStr === correctStr){
        fb.textContent = "¡Genial! Lo has clavado ✅";
        fb.className = "feedback good";
        this.addScore(15);
        setTimeout(() => this.startDecomposition(), 1200);
      } else {
        fb.textContent = "Mmm… revisa el orden DM–UM–C–D–U.";
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();

        const panel = $(".panel", this.el.content);
        panel.classList.add("shake");
        setTimeout(()=>panel.classList.remove("shake"), 250);
      }
    }

    // --- GAME 3: CÓDIGO SECRETO ---
    startSecretCode(){
      this.state.currentGame = "code";
      this.setFooterVisible(true);
      this.resetHelp();

      const ops = [
        { label: "M", q: "(14 : 2) - 5", a: 2 },
        { label: "R", q: "3 x 5 - 2 x 5", a: 5 },
        { label: "A", q: "10 x 0 + 1", a: 1 },
        { label: "U", q: "3 x 5", a: 15 },
        { label: "P", q: "1 + 8 x 2", a: 17 }
      ];
      const currentOp = ops[Math.floor(Math.random()*ops.length)];

      this.state.currentProblem = { type:"code", ...currentOp };

      this.el.content.innerHTML = `
        <div class="max-w-4xl mx-auto">
          <div class="panel text-center">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="font-header text-3xl font-extrabold text-rose-600">🕵️ Código Secreto</h2>
              <span class="badge">+20 pts</span>
            </div>

            <div class="mascot mb-4 text-left">
              <div class="face">🦊</div>
              <div class="bubble">
                Resuelve la operación con el orden correcto.
                <small>Paréntesis → ×/÷ → +/−</small>
              </div>
            </div>

            <div class="inline-block bg-white/80 border-2 border-blue-200 rounded-2xl px-5 py-4 mb-4">
              <div class="text-sm font-extrabold opacity-80 mb-1">La letra vale…</div>
              <div class="text-4xl md:text-5xl font-extrabold font-mono">
                ${currentOp.label} = ${currentOp.q.replace(/x/g,"×").replace(/:/g,"÷")}
              </div>
            </div>

            <div class="flex items-center justify-center gap-2 mb-3">
              <span class="text-2xl font-extrabold">${currentOp.label} =</span>
              <input id="codeAnswer" class="kid-input" type="number" inputmode="numeric" placeholder="?" />
            </div>

            <button id="codeCheck" class="btn w-full md:w-auto justify-center" type="button">
              <i class="fa-solid fa-unlock-keyhole"></i>
              <span>Descifrar</span>
            </button>

            <div id="codeFeedback" class="feedback mt-4"></div>
          </div>
        </div>
      `;

      $("#codeCheck").addEventListener("click", () => this.checkSecretCode());
      $("#codeAnswer").addEventListener("keydown", (e) => {
        if(e.key === "Enter") this.checkSecretCode();
      });
      $("#codeAnswer").focus();
    }

    checkSecretCode(){
      const p = this.state.currentProblem;
      const fb = $("#codeFeedback");
      const input = $("#codeAnswer");
      const val = parseInt(input.value, 10);

      if(Number.isNaN(val)){
        fb.textContent = "Escribe un número 🙂";
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();
        input.classList.add("shake");
        setTimeout(()=>input.classList.remove("shake"), 250);
        return;
      }

      if(val === p.a){
        fb.textContent = "¡Código correcto! 🔓✨";
        fb.className = "feedback good";
        this.addScore(20);
        setTimeout(() => this.startSecretCode(), 1100);
      } else {
        fb.textContent = "No coincide… revisa el orden de operaciones.";
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();
        input.classList.add("shake");
        setTimeout(()=>input.classList.remove("shake"), 250);
      }
    }

    // --- GAME 4: GEOMETRÍA ---
    startGeometry(){
      this.state.currentGame = "geo";
      this.setFooterVisible(true);
      this.resetHelp();

      const isSquare = Math.random() > 0.5;
      const sides = isSquare ? 4 : 3;
      const sideLength = Math.floor(Math.random()*10) + 2;
      const perimeter = sideLength * sides;

      this.state.currentProblem = { type:"geo", isSquare, sides, sideLength, perimeter };

      const shapeName = isSquare ? "Cuadrado" : "Triángulo equilátero";
      const shapeHtml = isSquare
        ? `<div class="w-28 h-28 bg-blue-200 border-4 border-blue-500 rounded-xl"></div>`
        : `<div class="w-0 h-0 border-l-[58px] border-l-transparent border-r-[58px] border-r-transparent border-b-[100px] border-b-emerald-500 drop-shadow-sm"></div>`;

      this.el.content.innerHTML = `
        <div class="max-w-4xl mx-auto">
          <div class="panel text-center">
            <div class="flex items-center justify-between gap-2 mb-3">
              <h2 class="font-header text-3xl font-extrabold text-orange-600">📐 Geometría Veloz</h2>
              <span class="badge">+10 pts</span>
            </div>

            <div class="mascot mb-4 text-left">
              <div class="face">🦊</div>
              <div class="bubble">
                Si sabes el perímetro, puedes hallar el lado.
                <small>lado = perímetro ÷ número de lados</small>
              </div>
            </div>

            <div class="flex justify-center mb-4">
              <div class="w-56 h-56 flex items-center justify-center rounded-2xl bg-white/80 border-2 border-orange-200">
                ${shapeHtml}
              </div>
            </div>

            <div class="inline-block bg-white/80 border-2 border-orange-200 rounded-2xl px-5 py-4 mb-4">
              <div class="text-lg font-extrabold">
                ${shapeName} con <strong>${sides}</strong> lados.
              </div>
              <div class="text-lg font-bold opacity-90">
                Perímetro = <strong>${perimeter} cm</strong>
              </div>
              <div class="mt-1 font-extrabold">¿Cuánto mide cada lado?</div>
            </div>

            <div class="flex items-center justify-center gap-2 mb-3">
              <input id="geoAnswer" class="kid-input" type="number" inputmode="numeric" placeholder="0" />
              <span class="text-2xl font-extrabold opacity-80">cm</span>
            </div>

            <button id="geoCheck" class="btn w-full md:w-auto justify-center" type="button">
              <i class="fa-solid fa-ruler-combined"></i>
              <span>Comprobar</span>
            </button>

            <div id="geoFeedback" class="feedback mt-4"></div>
          </div>
        </div>
      `;

      $("#geoCheck").addEventListener("click", () => this.checkGeometry());
      $("#geoAnswer").addEventListener("keydown", (e) => {
        if(e.key === "Enter") this.checkGeometry();
      });
      $("#geoAnswer").focus();
    }

    checkGeometry(){
      const p = this.state.currentProblem;
      const fb = $("#geoFeedback");
      const input = $("#geoAnswer");
      const val = parseFloat(input.value);

      if(Number.isNaN(val)){
        fb.textContent = "Escribe un número 🙂";
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();
        input.classList.add("shake");
        setTimeout(()=>input.classList.remove("shake"), 250);
        return;
      }

      if(val === p.sideLength){
        fb.textContent = "¡Exacto! 🎯";
        fb.className = "feedback good";
        this.addScore(10);
        setTimeout(() => this.startGeometry(), 1200);
      } else {
        fb.textContent = `Pista rápida: ${p.perimeter} ÷ ${p.sides}…`;
        fb.className = "feedback bad";
        this.bumpTries();
        this.miss();
        input.classList.add("shake");
        setTimeout(()=>input.classList.remove("shake"), 250);
      }
    }
  }

  window.addEventListener("DOMContentLoaded", () => {
    // eslint-disable-next-line no-new
    new MathApp();
  });
})();
