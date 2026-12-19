// The dashed box for choosing a file by click, keyboard, or drag and drop.
import { useState } from 'react';

// onFiles receives an array, because several files can be dropped at once.
export function FileDropZone({ file, disabled, onFiles }) {
  const [isDragOver, setIsDragOver] = useState(false);

  function handleDragOver(event) {
    // Without this, the browser would refuse the drop and open the file instead.
    event.preventDefault();
    if (!disabled) setIsDragOver(true);
  }

  function handleDragLeave(event) {
    // Moving onto the text inside the box also fires this event, so ignore that case.
    if (!event.currentTarget.contains(event.relatedTarget)) setIsDragOver(false);
  }

  function handleDrop(event) {
    event.preventDefault();
    setIsDragOver(false);
    const files = [...event.dataTransfer.files];
    if (!disabled && files.length > 0) onFiles(files);
  }

  function handleChange(event) {
    const files = [...event.target.files];
    // Clear the input, so choosing the same file again still counts as a change.
    event.target.value = '';
    if (files.length > 0) onFiles(files);
  }

  // A label passes clicks to the input inside it, so the whole box opens the file picker.
  return (
    <label
      className={`drop-zone ${isDragOver ? 'drag-over' : ''} ${disabled ? 'disabled' : ''}`}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      <input
        type="file"
        accept=".csv"
        className="visually-hidden"
        disabled={disabled}
        onChange={handleChange}
      />
      <span>Drop a CSV file here or click to choose</span>
      {file && <strong className="file-name">{file.name}</strong>}
    </label>
  );
}
