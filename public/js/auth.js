$('#auth-form').onsubmit = safe(async (e) => {
    e.preventDefault();
    const form = e.target;
    const data = formData(form);
    await api('/auth/' + form.dataset.action, 'POST', data);
    location.href = '/dashboard.html';
});
