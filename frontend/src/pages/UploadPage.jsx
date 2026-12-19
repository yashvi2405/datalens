// Upload a CSV file, then go to its report.
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { getApiError, uploadReport } from '../api/reports.js';
import { ErrorBox } from '../components/ErrorBox.jsx';
import { FileDropZone } from '../components/FileDropZone.jsx';

const MAX_UPLOAD_MB = 5;

// Returns what is wrong with the chosen files, or null. This is only for quick feedback:
// the backend makes the real checks.
function findProblem(files) {
  if (files.length > 1) return 'Choose one file at a time.';
  const [file] = files;
  if (!file.name.toLowerCase().endsWith('.csv')) return 'Only .csv files are accepted.';
  if (file.size > MAX_UPLOAD_MB * 1024 * 1024) return `File is larger than ${MAX_UPLOAD_MB} MB.`;
  return null;
}

export function UploadPage() {
  const [file, setFile] = useState(null);
  const [error, setError] = useState(null);
  const [isUploading, setIsUploading] = useState(false);
  const navigate = useNavigate();

  function handleFiles(files) {
    const problem = findProblem(files);
    setFile(problem ? null : files[0]);
    setError(problem ? { message: problem } : null);
  }

  async function handleUpload() {
    setError(null);
    setIsUploading(true);
    try {
      const report = await uploadReport(file);
      navigate(`/reports/${report._id}`);
    } catch (err) {
      // Keep the file, so the user can try again.
      setError(getApiError(err));
      setIsUploading(false);
    }
  }

  return (
    <>
      <h1>Upload a CSV file</h1>
      <p className="muted">Get a data quality report. CSV files up to {MAX_UPLOAD_MB} MB.</p>
      <FileDropZone file={file} disabled={isUploading} onFiles={handleFiles} />
      <ErrorBox error={error} />
      <button type="button" disabled={!file || isUploading} onClick={handleUpload}>
        Upload
      </button>
      {isUploading && <p role="status">Uploading and checking your file...</p>}
    </>
  );
}
