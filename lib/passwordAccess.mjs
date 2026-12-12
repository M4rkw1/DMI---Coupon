export async function passwordAccess(auth, mode, {email='', password='', origin=''}) {
  let result;
  if (['register','update'].includes(mode) && password.length < 12) throw new Error('Use at least 12 characters for your password.');
  if (mode === 'register') result = await auth.signUp({email:email.trim(),password,options:{emailRedirectTo:`${origin}/account`}});
  else if (mode === 'login') result = await auth.signInWithPassword({email:email.trim(),password});
  else if (mode === 'recover') result = await auth.resetPasswordForEmail(email.trim(),{redirectTo:`${origin}/account`});
  else if (mode === 'update') result = await auth.updateUser({password});
  else throw new Error('Unknown account action.');
  if (result.error) throw result.error;
  return result.data;
}
