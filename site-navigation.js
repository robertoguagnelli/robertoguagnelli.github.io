document.querySelectorAll('[data-cv-download]').forEach(function (link) {
  link.addEventListener('click', function (event) {
    if (event.button !== 0 || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    window.open(link.href, '_blank', 'noopener,noreferrer');
    var download = document.createElement('a');
    download.href = link.href;
    download.download = 'Roberto_Guagnelli_CV.pdf';
    download.hidden = true;
    document.body.appendChild(download);
    download.click();
    download.remove();
  });
});
