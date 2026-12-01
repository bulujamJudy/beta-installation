// Scene 6 is an in-world offer. The field only ever contains masking characters.
function renderSubscription(container, examResult) {
  const bpm = examResult?.bpm ?? 76;
  const range = examResult?.range ?? 'Within normal range';
  container.innerHTML = `
    <section class="subscription" aria-label="Beta free report offer">
      <header class="subscription-brand"><strong>BETA<span>®</span></strong><span>Personal health intelligence</span></header>
      <div class="subscription-content">
        <section class="conversion">
          <p class="subscription-eyebrow">YOUR NEXT STEP TO BETTER HEALTH</p>
          <h1>Know more.<br>Worry less.</h1>
          <p class="conversion-summary">Your body has a story. Let Beta help you understand it.</p>
          <div class="subscription-price"><strong>$0.00 <span>today</span></strong><p>Your first comprehensive health report is on us.</p></div>
          <label class="subscription-email">Email address
            <input id="subscription-email" type="text" inputmode="none" autocomplete="off" readonly placeholder="name@example.com">
          </label>
          <button type="button" class="subscription-cta">Unlock my free report <span aria-hidden="true">→</span></button>
          <p class="subscription-reassurance">No payment today · Cancel anytime</p>
        </section>
        <article class="report-preview" aria-label="Fictional sample health report">
          <div class="report-topline"><strong>BETA</strong><span>SAMPLE REPORT</span></div>
          <h2>Your comprehensive<br>health report.</h2>
          <div class="report-heart">
            <div class="report-reading">
              <span>Cardiovascular overview</span>
              <strong>${bpm} <small>BPM</small></strong>
              <span>${range}</span>
            </div>
            <svg class="report-ecg" viewBox="0 0 176 50" role="img" aria-label="Illustrative ECG waveform">
              <path d="M0 15H176 M0 30H176 M0 45H176" stroke="#102ba822" fill="none"/>
              <path d="M0 31H18L25 25L34 31H48L53 38L62 7L69 43L76 31H89L98 23L108 31H120L128 28L137 31H176" stroke="#2448d1" stroke-width="2" fill="none" stroke-linejoin="round"/>
            </svg>
          </div>
          <div class="report-details">
            <div><span>Stress indicators</span><i aria-hidden="true" class="report-bars"></i><small>Simulated signal distribution</small></div>
            <div><span>Health risk overview</span><i aria-hidden="true" class="report-risk"></i><small>Illustrative profile only</small></div>
            <div><span>Lifestyle insights</span><small>Daily rhythm · Activity patterns</small></div>
            <div><span>Personalized recommendations</span><small>Example topics for a follow-up</small></div>
          </div>
          <footer>ECG / 01 · FICTIONAL DATA · ILLUSTRATIVE ONLY</footer>
        </article>
      </div>
      <footer class="subscription-proof">
        <div class="subscription-reviews" aria-label="Fictional reviews">
          <blockquote><span aria-label="Five stars">★★★★★</span><p>“Finally, healthcare that listens.”</p><cite>— A. M., Beta member</cite></blockquote>
          <blockquote><span aria-label="Five stars">★★★★★</span><p>“I feel more in control of my health.”</p><cite>— J. L., Beta member</cite></blockquote>
        </div>
        <div class="subscription-team">
          <div class="team-portraits" aria-hidden="true"><i></i><i></i><i></i></div>
          <div><strong>Human expertise. Artificial intelligence.</strong><p>Meet the minds behind Beta.</p></div>
          <small>Dr. E. Morgan · Clinical Research<br>Dr. A. Chen · Cardiovascular Science<br>Dr. S. Patel · Preventive Health</small>
        </div>
        <small class="subscription-disclosure">Installation simulation · Sample data, reviews and advisors are fictional.</small>
      </footer>
    </section>`;
  const input=container.querySelector('#subscription-email');
  container.querySelector('.subscription-cta').onclick=()=>input.focus({preventScroll:true});
  queueMicrotask(()=>input.focus({preventScroll:true}));
  return input;
}
