import { supabaseAdmin } from '../../lib/supabase';
import { createAnnualMembershipHandler } from '../../lib/annualMembershipApi.mjs';
export default createAnnualMembershipHandler({supabaseAdmin});
