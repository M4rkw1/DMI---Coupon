import {supabaseAdmin,isAdmin} from '../../lib/supabase';
import {createRegisterHandler} from '../../lib/playerRegisterApi.mjs';
export default createRegisterHandler({supabaseAdmin,isAdmin});
