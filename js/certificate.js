const token = localStorage.getItem("token");
const certificateBox = document.getElementById("certificateBox");
const downloadCertificateBtn = document.getElementById("downloadCertificateBtn");

const params = new URLSearchParams(window.location.search);
const courseId = params.get("course");

if (!token) {
  alert("Please login first.");
  window.location.href = "login.html";
}

async function loadCertificate() {
  try {
    const certResponse = await fetch("http://localhost:5000/api/certificates", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const userResponse = await fetch("http://localhost:5000/api/auth/me", {
      headers: {
        Authorization: `Bearer ${token}`
      }
    });

    const certificates = await certResponse.json();
    const userData = await userResponse.json();

    if (!certResponse.ok) {
      certificateBox.innerHTML = `<p>${certificates.error || "Failed to load certificate."}</p>`;
      return;
    }

    if (!userResponse.ok) {
      certificateBox.innerHTML = `<p>${userData.error || "Failed to load user data."}</p>`;
      return;
    }

    const matchingCertificate = certificates.find(
      cert => String(cert.course_id) === String(courseId)
    );

    if (!matchingCertificate) {
      certificateBox.innerHTML = "<p>No certificate found for this course.</p>";
      if (downloadCertificateBtn) {
        downloadCertificateBtn.style.display = "none";
      }
      return;
    }

    const learnerName = userData.user?.name || "Learner";

    certificateBox.innerHTML = `
      <div class="certificate-card" id="printableCertificate">
        <div class="certificate-inner">
          <h2 class="certificate-title">Certificate of Completion</h2>
          <p class="certificate-subtitle">This is proudly presented to</p>

          <h3 class="certificate-name">${learnerName}</h3>

          <p class="certificate-text">for successfully completing the course</p>

          <h3 class="certificate-course">${matchingCertificate.title}</h3>

          <p class="certificate-text">
            Issued on ${new Date(matchingCertificate.issued_at).toLocaleDateString()}
          </p>

          <div class="certificate-footer">
            <div>
              <p><strong>Certificate Code:</strong></p>
              <p>${matchingCertificate.certificate_code}</p>
            </div>

            <div class="signature-box">
              <div class="signature-line"></div>
              <p>Authorized Signature</p>
            </div>
          </div>
        </div>
      </div>
    `;
  } catch (error) {
    console.error("Certificate page error:", error);
    certificateBox.innerHTML = "<p>Something went wrong.</p>";
    if (downloadCertificateBtn) {
      downloadCertificateBtn.style.display = "none";
    }
  }
}

if (downloadCertificateBtn) {
  downloadCertificateBtn.addEventListener("click", () => {
    window.print();
  });
}

loadCertificate();