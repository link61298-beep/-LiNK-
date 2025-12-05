
document.addEventListener('DOMContentLoaded', () => {
  const verifyBtn = document.querySelector('#verify-items-btn');
  const checkboxes = () => Array.from(document.querySelectorAll('.match-checkbox'));


  function statusOfRow(cb) {
   
    const row = cb.closest('tr');
    return (row && row.dataset.status) ? row.dataset.status.toLowerCase() : '';
  }

  
  document.addEventListener('change', (e) => {
    if (!e.target.classList.contains('match-checkbox')) return;
    const all = checkboxes();
    const checked = all.filter(c=>c.checked);

  
    if (checked.length > 2) {
      e.target.checked = false;
      alert('You can only select 2 items to match.');
      return;
    }

    
    if (verifyBtn) verifyBtn.disabled = (checked.length !== 2);
  });

  if (!verifyBtn) return;

  verifyBtn.addEventListener('click', async () => {
    const all = checkboxes();
    const checked = all.filter(c=>c.checked);

    if (checked.length !== 2) {
      alert('Select exactly 2 items (one lost and one found) before verifying.');
      return;
    }

    const statuses = checked.map(c => statusOfRow(c));
 
    const sset = new Set(statuses);
    if (!(sset.has('lost') && sset.has('found'))) {
      alert('You must select one LOST item and one FOUND item to verify.');
      return;
    }


    const ids = checked.map(c => c.value);


    if (!confirm('Verify these two items? This will mark them as verified.')) return;

    try {
      verifyBtn.disabled = true;
      verifyBtn.textContent = 'Verifying...';

      const resp = await fetch('/admin/listings/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids })
      });

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(txt || 'Server error');
      }
      const data = await resp.json();

  
      data.ids.forEach(id => {
        const cb = document.querySelector(`.match-checkbox[value="${id}"]`);
        if (!cb) return;
        const row = cb.closest('tr');
    
        const cell = cb.parentElement;
        cell.innerHTML = '<span class="verified-text">Verified</span>';
    
        if (row) row.dataset.verified = '1';
      });

      verifyBtn.textContent = 'Verified';
      setTimeout(()=>{
        verifyBtn.textContent = 'Verify Items';
        verifyBtn.disabled = true; 
      }, 900);

    } catch (err) {
      console.error(err);
      alert('Verification failed: ' + (err.message||'unknown'));
      verifyBtn.disabled = false;
      verifyBtn.textContent = 'Verify Items';
    }
  });

});