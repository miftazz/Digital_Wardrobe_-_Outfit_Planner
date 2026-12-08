const explore = $('#outfits').dataset.explore === 'true';
function details(outfit) {
    $('#detail-name').textContent = outfit.name;
    $('#detail-info').textContent = (explore ? 'By ' + outfit.creator + ' — ' : '') + (outfit.description || 'No description.');
    preview($('#detail-preview'), outfit.canvasData, explore ? outfit._id : null);
    $('#details').showModal();
}
$('#close-details').onclick = () => $('#details').close();
async function load() {
    const outfits = await api(explore ? '/outfits/explore' : '/outfits');
    const list = $('#outfits');
    list.replaceChildren();
    for (const outfit of outfits) {
        const card = outfitCard(outfit, explore);
        const actions = element('div', undefined, 'actions');
        const view = element('button', 'View', 'outline');
        view.onclick = () => details(outfit);
        actions.append(view);
        if (!explore) {
            const edit = element('a', 'Edit', 'button outline');
            edit.href = '/create.html?id=' + outfit._id;
            const remove = element('button', 'Delete', 'outline danger');
            remove.onclick = safe(async () => {
                if (confirm('Delete this outfit?')) {
                    await api('/outfits/' + outfit._id, 'DELETE');
                    await load();
                    message('Outfit deleted.');
                }
            });
            actions.append(edit, remove);
        }
        card.append(actions);
        list.append(card);
    }
    if (!outfits.length)
        list.textContent = explore ? 'No public outfits from other members yet.' : 'No saved outfits yet. Create your first look!';
}
safe(load)();
