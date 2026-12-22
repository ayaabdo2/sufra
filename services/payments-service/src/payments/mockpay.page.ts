/** HTML of the MockPay hosted checkout — imitates a third-party gateway page (clearly labelled as a sandbox). */
export function mockPayPage(p: { id: string; reference: string; amount: number; currency: string; description: string; status: string }, returnUrl: string) {
  const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
  const amount = new Intl.NumberFormat('en-EG').format(p.amount);
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>MockPay Sandbox — ${esc(p.reference)}</title>
<style>
*{box-sizing:border-box}body{margin:0;min-height:100vh;display:grid;place-items:center;font-family:ui-sans-serif,system-ui,-apple-system,Segoe UI,Roboto;background:radial-gradient(circle at 20% 20%,#1e1b4b,#0b0b12 60%);color:#e5e7eb}
.card{width:min(420px,92vw);background:#111827;border:1px solid #312e81;border-radius:18px;padding:28px;box-shadow:0 30px 80px #0008}
.brand{display:flex;align-items:center;gap:10px;font-weight:800;letter-spacing:.5px}.logo{width:34px;height:34px;border-radius:10px;background:linear-gradient(135deg,#818cf8,#c084fc);display:grid;place-items:center;color:#111;font-weight:900}
.badge{margin-left:auto;font-size:11px;background:#422006;color:#fbbf24;padding:4px 8px;border-radius:999px}
.amount{font-size:34px;font-weight:800;margin:22px 0 4px}.desc{color:#9ca3af;font-size:14px;margin-bottom:20px}
label{display:block;font-size:12px;color:#9ca3af;margin:12px 0 6px}input{width:100%;padding:12px 14px;border-radius:10px;border:1px solid #374151;background:#0b1220;color:#fff;font-size:15px;font-family:ui-monospace,monospace}
.row{display:flex;gap:10px}.row>div{flex:1}button{width:100%;margin-top:18px;padding:14px;border:0;border-radius:12px;font-weight:700;font-size:15px;cursor:pointer}
.pay{background:linear-gradient(135deg,#6366f1,#a855f7);color:#fff}.decline{background:transparent;color:#f87171;border:1px solid #7f1d1d;margin-top:10px}
.msg{margin-top:14px;font-size:13px;min-height:18px;color:#a5b4fc}.foot{margin-top:18px;font-size:11px;color:#6b7280;text-align:center}
</style></head><body><div class="card">
<div class="brand"><div class="logo">M</div>MockPay<span class="badge">SANDBOX</span></div>
<div class="amount">${esc(p.currency)} ${amount}</div>
<div class="desc">${esc(p.description)}<br><small>Ref ${esc(p.reference)}</small></div>
${p.status !== 'pending' ? `<div class="msg">This payment is already <b>${esc(p.status)}</b>.</div><button class="pay" onclick="location.href='${esc(returnUrl)}'">Back to Sufra</button>` : `
<label>Card number</label><input id="card" value="4242 4242 4242 4242" inputmode="numeric">
<div class="row"><div><label>Expiry</label><input value="12/29"></div><div><label>CVC</label><input value="123"></div></div>
<button class="pay" onclick="pay('success')">Pay ${esc(p.currency)} ${amount}</button>
<button class="decline" onclick="pay('decline')">Simulate a declined card</button>
<div class="msg" id="msg"></div>`}
<div class="foot">Simulated payment provider for the Sufra CS425 project — no real money moves.</div>
</div>
<script>
async function pay(outcome){
  const msg=document.getElementById('msg');msg.textContent='Processing payment…';
  document.querySelectorAll('button').forEach(b=>b.disabled=true);
  const r=await fetch(location.pathname.replace('/checkout/','/')+'/pay',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({cardNumber:document.getElementById('card').value,outcome})});
  const j=await r.json().catch(()=>({}));
  if(!r.ok){msg.textContent=(j.error&&j.error.message)||'Payment error';document.querySelectorAll('button').forEach(b=>b.disabled=false);return;}
  msg.textContent=outcome==='success'?'Approved ✓ — the provider will now send a webhook. Redirecting…':'Declined ✗ — redirecting…';
  setTimeout(()=>location.href=${JSON.stringify(returnUrl)},1200);
}
</script></body></html>`;
}
