'use strict';

for (const picker of document.querySelectorAll('.photo-picker')) {
  const boxes = picker.querySelectorAll('input');
  function update() {
    picker.querySelector('output').textContent =
      Array.from(boxes).filter(box => box.checked).length + ' / ' + boxes.length;
  }
  picker.addEventListener('change', update);
  update();
}
