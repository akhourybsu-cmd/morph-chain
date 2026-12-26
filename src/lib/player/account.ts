import { createClient, type User } from "@supabase/supabase-js";
import { pagePath } from "../searchPages";
import { getEasternDateString } from "../dateUtils";
import { localData, playerKey, setPlayerScope } from "../localData";
import { playerStore } from "./cloud";
import { pendingKey, playerDevice } from "./device";
import { snapshot, type Snapshot } from "./progress";

// Supabase chooses persistent storage when available and falls back to
// memory when a private browsing session denies access to localStorage.
const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
// Kids links load their own document in both directions. Don't open a
// parent's saved session, even when the static host serves /kids/index.html.
const kids = typeof location !== "undefined" && pagePath(location.pathname) === "/kids";
export const client = url && key && !kids ? createClient(url,key) : null;
export type Status = "starting" | "guest" | "saving" | "synced" | "waiting";
export const syncText = {
  starting:"Checking account…", guest:"Guest · This device", saving:"Syncing progress…",
  synced:"Progress synced", waiting:"Sync pending · Retry",
};

export type Account = {
  user: User | null; status: Status; restoring: boolean; recovery: boolean; version: number;
};
let state: Account = { user:null, status:client ? "starting" : "guest", restoring:!!client, recovery:false, version:0 };
const subscribers = new Set<() => void>();
function publish(patch: Partial<Account>) {
  state = {...state,...patch};
  subscribers.forEach(notify => notify());
}
export const currentAccount = () => state;
export function subscribeAccount(notify: () => void) {
  subscribers.add(notify);
  return () => { subscribers.delete(notify); };
}

let request: ((delay?: number) => void) | undefined;
let cancel: (() => void) | undefined;
let signup: { email: string; save?: Snapshot } | undefined;

function switchPlayer(user: User | null) {
  cancel?.();
  request = undefined;
  setPlayerScope("");
  if (!user) {
    publish({user:null, status:"guest", restoring:false, recovery:false, version:state.version+1});
    return;
  }
  let stopped = false, active = false, again = false, failures = 0;
  let timer: ReturnType<typeof setTimeout>;
  const guest = signup?.email === user.email?.toLowerCase() ? signup?.save : undefined;
  signup = undefined;
  const store = playerStore(client,user.id);
  const device = playerDevice(user.id, () => schedule(350), guest);
  const loading = !guest && !device.checkpoint();
  publish({user,status:"saving",restoring:loading,version:state.version+1});

  function schedule(delay=0) {
    if (stopped) return;
    clearTimeout(timer);
    if (state.user?.id===user.id && state.status!=="saving") publish({status:"saving"});
    timer=setTimeout(sync,delay);
  }

  async function sync() {
    if (stopped) return;
    if (active) { again = true; return; }
    active=true;
    try {
      const queue = device.queued();
      const current = device.checkpoint();
      const day = getEasternDateString();
      const next = await store(current,queue,day);
      if (stopped) return;
      const changed = device.apply(queue,next);
      again ||= Object.keys(device.queued()).length > 0 || day !== getEasternDateString();
      failures=0;
      publish({status:again?"saving":"synced", restoring:false,version:state.version+Number(changed)});
    } catch {
      if (stopped) return;
      failures++;
      publish({status:"waiting",restoring:false});
      clearTimeout(timer);
      timer=setTimeout(sync, Math.min(120000, 3000*2**Math.min(6,failures-1)));
    } finally {
      active=false;
      if (again && !stopped) { again=false; schedule(); }
    }
  }
  const offline = () => { if (!stopped) publish({status:"waiting",restoring:false}); };
  const resume = () => { if (!document.hidden) schedule(); };
  const otherTab = (event: StorageEvent) => {
    if (event.key===playerKey(pendingKey) && event.newValue) schedule(750);
  };
  window.addEventListener("storage",otherTab);
  window.addEventListener("online",resume);
  window.addEventListener("offline",offline);
  document.addEventListener("visibilitychange",resume);
  const timeout = setTimeout(() => { if (state.restoring) offline(); },8500);
  request=schedule;
  cancel=()=>{
    stopped=true;
    clearTimeout(timer);
    clearTimeout(timeout);
    window.removeEventListener("storage",otherTab);
    window.removeEventListener("online",resume);
    window.removeEventListener("offline",offline);
    document.removeEventListener("visibilitychange",resume);
  };
  schedule();
}

export function startAccounts() {
  if (!client) return;
  const {data} = client.auth.onAuthStateChange((event,session)=>{
    if (event==="PASSWORD_RECOVERY") publish({recovery:true});
    const user = session?.user ?? null;
    if (state.status==="starting" || user?.id !== state.user?.id) switchPlayer(user);
    else if (event==="USER_UPDATED" || event==="TOKEN_REFRESHED") {
      publish({user});
      request?.();
    }
  });
  return () => { data.subscription.unsubscribe(); cancel?.(); };
}

export function refreshPlayer() { request?.(); }
export const dismissRecovery = () => publish({recovery:false});
export function pendingSaves() { return !!localData.getItem(pendingKey); }

export type Mode = "login" | "create" | "forgot" | "reset";
export async function authenticate(mode: Mode, address: string, password: string, copy: boolean) {
  if (!client) throw Error("Account service unavailable");
  const email = address.trim().toLowerCase();
  const returnTo = window.location.origin + "/";
  if (mode === "create") {
    signup = { email, save:copy ? snapshot(getEasternDateString()) : undefined };
    try {
      const {data,error} = await client.auth.signUp({email,password,options:{emailRedirectTo:returnTo}});
      if (error) throw error;
      if (!data.session) return "Check your email to confirm your account, then sign in. Your guest progress stays on this device.";
    } finally { signup=undefined; }
  } else if (mode==="login") {
    const {error} = await client.auth.signInWithPassword({email,password});
    if (error) throw error;
  } else if (mode==="forgot") {
    const {error} = await client.auth.resetPasswordForEmail(email,{redirectTo:returnTo});
    if (error) throw error;
    return "If an account matches that email, a password reset link is on its way.";
  } else {
    const {error} = await client.auth.updateUser({password});
    if (error) throw error;
    dismissRecovery();
  }
}

export async function signOut() {
  const {error} = await client.auth.signOut({scope:"local"});
  if (error) throw error;
}
