safe(async () => {
    const user = await api('/auth/me');
    $('#email').textContent = user.email;
    $('#profile-form').elements.name.value = user.name;
})();
$('#profile-form').onsubmit = safe(async (e) => {
    e.preventDefault();
    await api('/auth/profile', 'PUT', formData(e.target));
    message('Name updated.');
});
$('#password-form').onsubmit = safe(async (e) => {
    e.preventDefault();
    await api('/auth/password', 'PUT', formData(e.target));
    e.target.reset();
    message('Password changed.');
});
$('#delete-form').onsubmit = safe(async (e) => {
    e.preventDefault();
    if (confirm('Permanently delete your account and all your data?')) {
        await api('/auth/account', 'DELETE', formData(e.target));
        location.href = '/';
    }
});
