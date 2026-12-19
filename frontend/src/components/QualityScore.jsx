// A quality score, coloured by how good it is.
function scoreLevel(score) {
  if (score >= 80) return 'good';
  if (score >= 50) return 'fair';
  return 'poor';
}

export function QualityScore({ score }) {
  return <strong className={`score-${scoreLevel(score)}`}>{score}</strong>;
}
