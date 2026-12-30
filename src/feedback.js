// Use the active modal as the host so errors stay visible above the backdrop.
export function notify(message) {
    document.querySelectorAll('.notice').forEach(item => item.remove());
    const host = Array.from(document.querySelectorAll('dialog[open]')).at(-1) || document.body;
    const notice = document.createElement('div');
    notice.className = 'notice';
    notice.setAttribute('role', 'status');
    const text = document.createElement('span');
    text.textContent = message;
    const close = document.createElement('button');
    close.type = 'button';
    close.setAttribute('aria-label', 'Chiudi avviso');
    close.textContent = '×';
    close.onclick = () => notice.remove();
    notice.append(text, close);
    host.append(notice);
    setTimeout(() => notice.remove(), Math.max(5500, String(message).length * 75));
}

export function ask(message, initial, readOnly = false) {
    return new Promise(resolve => {
        const dialog = document.createElement('dialog');
        dialog.className = 'panel question';
        const form = document.createElement('form');
        form.method = 'dialog';
        const title = document.createElement('h2');
        title.textContent = initial === undefined ? 'Conferma operazione' : message;
        dialog.setAttribute('aria-label', title.textContent);
        const description = document.createElement('p');
        description.textContent = message;
        const field = document.createElement('input');
        field.className = 'input-field';
        field.value = initial ?? '';
        field.readOnly = readOnly;
        field.autocomplete = 'off';
        field.setAttribute('aria-label', message);
        const cancel = document.createElement('button');
        cancel.type = 'button';
        cancel.className = 'cancel';
        cancel.textContent = 'Annulla';
        cancel.onclick = () => dialog.close();
        const ok = document.createElement('button');
        ok.className = 'primary';
        ok.value = 'yes';
        ok.textContent = readOnly ? 'Chiudi' : 'Conferma';
        form.append(title, initial === undefined ? description : field, ok);
        if (!readOnly) form.append(cancel);
        dialog.append(form);
        document.body.append(dialog);
        dialog.onclose = () => {
            const yes = dialog.returnValue === 'yes';
            resolve(initial === undefined ? yes : (yes ? field.value : null));
            dialog.remove();
        };
        dialog.showModal();
        if (initial !== undefined) field.select();
        else cancel.focus();
    });
}
