// Shows an error from getApiError: a message, and any extra details as a list.
export function ErrorBox({ error }) {
  if (!error) return null;

  return (
    // role="alert" makes screen readers announce the error when it appears.
    <div className="error-box" role="alert">
      <p>{error.message}</p>
      {error.errors?.length > 0 && (
        <ul>
          {error.errors.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
