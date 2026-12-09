import { ANNUAL_FEE_LABEL } from '../lib/annualConfig.mjs';
export default function CouponRules({ leagueReleased = false }) {
  return <section className="playerPanel playerRules">
    <details>
      <summary>How to play &amp; coupon rules</summary>
      <h2>⚽ THE RIGSIDE COUPON</h2>
      <h3>1. Weekly Coupon – How to Play &amp; Rules</h3>
      <h4>Entry &amp; Payment</h4>
      <ol>
        <li>The weekly entry fee is £10 / €10 / $10 per entry.</li>
        <li>Payment is preferred via bank transfer or Revolut.</li>
        <li>Entries can be submitted online through the website or using the traditional “Old School” paper coupon.</li>
        <li>Paper entries must be handed into the Tech Office or submitted as a clear, readable photograph via WhatsApp or email.</li>
        <li>Both entry and payment must be received before the scheduled kick-off of the first fixture.</li>
        <li>Entrants are responsible for checking that their predictions have been submitted correctly and payment has been received.</li>
        <li>No entries, amendments or changes to predictions will be accepted after the coupon deadline.</li>
      </ol>
      <h4>Scoring</h4>
      <table aria-label="Weekly prediction points">
        <thead><tr><th scope="col">Prediction</th><th scope="col">Points</th></tr></thead>
        <tbody>
          <tr><td>Exact score</td><td>3</td></tr>
          <tr><td>Correct result (home win, draw or away win)</td><td>1</td></tr>
          <tr><td>Incorrect prediction</td><td>0</td></tr>
        </tbody>
      </table>
      <p>An exact score earns three points in total, not four.</p>
      <h4>Match Results</h4>
      <ol>
        <li>Results are determined by the official score at the end of normal playing time, including stoppage time.</li>
        <li>For cup and knockout fixtures, extra time and penalty shootouts do not count.</li>
        <li>Postponed or abandoned fixtures will be void and will not contribute towards any entrant's final score.</li>
        <li>The final leaderboard will be confirmed once all qualifying fixtures have been completed and results verified.</li>
      </ol>
      <h4>Weekly Prize Pot</h4>
      <ol>
        <li>The weekly prize pot consists of 100% of the weekly entry fees collected, plus any applicable rollover.</li>
        <li>The entrant with the highest total score wins the entire weekly prize pot.</li>
        <li>In the event of a tie for first place, the prize pot will be divided equally between the qualifying joint winners.</li>
        <li>Unpaid entries are not eligible to receive prize money.</li>
        <li>If an unpaid entry would have won the coupon, the full weekly prize pot will roll over to the following week's competition.</li>
        <li>No entries on credit are permitted.</li>
      </ol>
      {leagueReleased && <><hr />
      <h3>2. 🏆 Rigside Champions League 2027</h3>
      <h4>Competition Overview</h4>
      <p>The Rigside Champions League is an optional annual competition running alongside the traditional weekly Rigside Coupon.</p>
      <p>The competition rewards consistent participation and performance throughout the calendar year, whilst encouraging regular weekly entries and maintaining the weekly prize pots.</p>
      <h4>Competition Period</h4>
      <ul>
        <li>Start: Week 1 of 2027.</li>
        <li>Finish: Week 52 of 2027.</li>
        <li>Annual membership fee: {ANNUAL_FEE_LABEL}.</li>
        <li>Payment deadline: 31 January 2027.</li>
      </ul>
      <h4>Registration</h4>
      <ol>
        <li>Visit <a href="https://dmi-coupon.vercel.app/">https://dmi-coupon.vercel.app/</a></li>
        <li>Register or sign into your account using the website's sign-in process.</li>
        <li>Save your entry name, department and contact details.</li>
        <li>Confirm that you wish to participate in the Champions League.</li>
        <li>Contact Mark to arrange payment and confirm your membership.</li>
        <li>Use the same registered account for all subsequent weekly coupon entries to ensure your league points are correctly recorded.</li>
      </ol>
      <p>Registering an account also saves your entry details, removing the need to manually enter your name each week.</p>
      <h4>Champions League Scoring</h4>
      <table aria-label="Champions League points">
        <thead><tr><th scope="col">Weekly achievement</th><th scope="col">League points</th></tr></thead>
        <tbody>
          <tr><td>Weekly participation</td><td>+1</td></tr>
          <tr><td>First place</td><td>+5</td></tr>
          <tr><td>Second place</td><td>+3</td></tr>
          <tr><td>Third place</td><td>+2</td></tr>
        </tbody>
      </table>
      <p>The participation point is awarded for each valid, paid weekly coupon entry, with additional bonus points awarded for finishing in the top three.</p>
      <p>League points are accumulated throughout the year and are separate from the points awarded for individual football predictions.</p>
      <h4>Annual Prize Pot</h4>
      <p>The annual membership fee of {ANNUAL_FEE_LABEL} per registered participant will be allocated as follows:</p>
      <ul>
        <li>🥇 First place: $100 per registered participant.</li>
        <li>🥈 Second place: $20 per registered participant.</li>
      </ul>
      <p>The final annual prize pot will depend on the total number of paid registered members.</p>
      <p>The annual prize pot is entirely separate from the weekly coupon prize pot.</p>
      <h4>Participation Rules</h4>
      <ol>
        <li>Champions League membership is entirely optional.</li>
        <li>Non-members can continue to enter and win the weekly Rigside Coupon as normal.</li>
        <li>Annual membership does not include weekly coupon entry fees.</li>
        <li>All weekly coupon entry and payment rules continue to apply.</li>
        <li>No separate set of predictions is required for the Champions League.</li>
        <li>Only valid, paid weekly entries qualify for Champions League points.</li>
        <li>The annual leaderboard will be updated following the completion of each weekly coupon.</li>
        <li>The annual prize pot will be distributed following the completion and verification of the final coupon of 2027.</li>
      </ol>
      </>}
      <hr />
      <h3>{leagueReleased ? '3. General Competition Rules' : '2. General Competition Rules'}</h3>
      <ul>
        <li>Participants must be aged 18 or over.</li>
        <li>Participation is strictly by invitation only.</li>
        <li>No credit is permitted.</li>
        <li>Entries and payments are subject to the published competition deadlines.</li>
        <li>Any scoring or administrative errors must be brought to the organiser's attention for review.</li>
        <li>All results and prize allocations are subject to final verification.</li>
      </ul>
      <p>{leagueReleased ? 'The Rigside Coupon and Rigside Champions League are private, informal, non-profit competitions.' : 'The Rigside Coupon is a private, informal, non-profit competition.'}</p>
      <p>The organiser takes no fee, commission or personal profit. 100% of entry money is allocated to the respective competition prize pots.</p>
      <h4>Payment</h4>
      <p>Weekly entry: £10 / €10 / $10.</p>
      {leagueReleased && <p>Champions League annual membership: {ANNUAL_FEE_LABEL}.</p>}
      <p><strong>£10 IN • WIN THE LOT ⚽💷</strong></p>
      <img src="/whatsapp-qr.png" alt="Scan to join the coupon WhatsApp group" width="120" height="120" />
    </details>
  </section>;
}
