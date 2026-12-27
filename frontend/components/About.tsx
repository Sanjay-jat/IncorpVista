export function About() {
  return (
    <article className="card about">
      <h1>About IncorpVista</h1>
      <p className="about-tagline">Corporate Identity &amp; Registry Intelligence</p>
      <h2>Format check</h2>
      <p>Valid means the identifier is correctly structured. It does not mean the company exists. Check means the structure is
        right but a code is not one we recognise.</p>
      <p>Format checks are not live MCA verification. Company details are matched against our available dataset snapshot, and recorded statuses may have changed since it was compiled.</p>
      <h2>Dataset coverage</h2>
      <p>Format checks work independently of dataset coverage. Current company records cover Rajasthan and Delhi and the snapshot contains 640,378 records.
        The latest registration date in the snapshot is 5 August 2026. The dataset download date is unknown.
        Recorded statuses are historical snapshot values, not live verification.</p>
      <h2>Limits</h2>
      <ul>
        <li>LLPINs do not encode state or year.</li>
        <li>FCRN format support is inferred from the dataset, not an officially confirmed MCA rule.</li>
        <li>Foreign LLP numbers (FLLPIN) are not supported.</li>
        <li>Up to 10,000 lines or 1,000,000 characters per check, 200 characters per line.</li>
      </ul>
      <footer className="developer">
        <h2>Developer</h2>
        <p>Sanjay</p>
        <ul>
          <li><a href="https://github.com/Sanjay-jat" target="_blank" rel="noopener noreferrer">GitHub profile</a></li>
          <li><a href="https://github.com/Sanjay-jat/filesure" target="_blank" rel="noopener noreferrer">Project repository</a></li>
        </ul>
      </footer>
    </article>
  );
}
