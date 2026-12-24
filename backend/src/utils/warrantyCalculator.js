function calculateWarrantyExpiry(installedDate, warrantyMonths) {
  const date = new Date(installedDate);
  const months = parseInt(warrantyMonths, 10) || 0;
  date.setMonth(date.getMonth() + months);
  return date;
}

function getWarrantyStatus(warrantyExpiryDate) {
  if (!warrantyExpiryDate) return 'Inactive';
  const now = new Date();
  const expiry = new Date(warrantyExpiryDate);
  return now < expiry ? 'Active' : 'Inactive';
}

function isExpiringWithinDays(warrantyExpiryDate, days = 30) {
  if (!warrantyExpiryDate) return false;
  const now = new Date();
  const expiry = new Date(warrantyExpiryDate);
  if (now >= expiry) return false; // already expired
  const diffTime = expiry - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  return diffDays > 0 && diffDays <= days;
}

function enrichInstallation(installation) {
  if (!installation) return null;
  const expiryDate = new Date(installation.warrantyExpiryDate);
  const warrantyStatus = getWarrantyStatus(expiryDate);
  const expiringSoon = isExpiringWithinDays(expiryDate, 30);
  return {
    ...installation,
    warrantyStatus,
    isExpiringSoon: expiringSoon
  };
}

module.exports = {
  calculateWarrantyExpiry,
  getWarrantyStatus,
  isExpiringWithinDays,
  enrichInstallation
};

