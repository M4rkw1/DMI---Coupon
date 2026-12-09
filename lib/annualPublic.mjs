import { ANNUAL_MEMBERSHIP_FEE } from './annualConfig.mjs';
import { SEASON, standings, leagueIsReleased } from './annualLeague.mjs';

// One projection for the public table: no account IDs, payments, contacts or audit records.
export function publicAnnualLeague(data) {
  if (!leagueIsReleased(data)) return { released: false };
  return {
    released: true, year: SEASON, membershipFee: ANNUAL_MEMBERSHIP_FEE,
    pot: data.members.filter(m => m.paid).length * ANNUAL_MEMBERSHIP_FEE,
    weeks: Object.values(data.weeks).filter(w => w.finalised).length,
    standings: standings(data).map(({id,name,entries,wins,seconds,thirds,points,position}) => ({
      name,entries,wins,seconds,thirds,points,position,
      weeklyPoints: Array.from({length:52}, (_,i) => {
        const week=data.weeks[i+1];
        if (!week?.finalised) return null;
        const score=week.scores.find(s => s.memberId===id);
        return score ? 1+score.bonus : 0;
      }),
    })),
  };
}
