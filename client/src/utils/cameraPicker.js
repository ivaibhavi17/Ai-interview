const PHONE_OR_VIRTUAL_HINTS = [
    'phone', 'droid', 'iriun', 'camo', 'link to windows', 'virtual', 'obs', 'epoccam', 'manycam', 'snap'
];

const LAPTOP_CAMERA_HINTS = [
    'integrated', 'internal', 'built-in', 'front', 'hd web', 'laptop', 'webcam',
    'usb2.0', 'hp ', 'lenovo', 'dell', 'asus', 'acer', 'realtek', 'chicony', 'bison', 'sunplus'
];

export function isPhoneOrVirtualCamera(label = '') {
    const lower = label.toLowerCase();
    return PHONE_OR_VIRTUAL_HINTS.some((hint) => lower.includes(hint));
}

export function pickPreferredSystemCamera(videoInputs = []) {
    if (!Array.isArray(videoInputs) || videoInputs.length === 0) return null;

    const laptopCam = videoInputs.find((d) => {
        const lower = (d.label || '').toLowerCase();
        return LAPTOP_CAMERA_HINTS.some((hint) => lower.includes(hint)) && !isPhoneOrVirtualCamera(lower);
    });
    if (laptopCam) return laptopCam;

    const nonPhone = videoInputs.find((d) => !isPhoneOrVirtualCamera(d.label || ''));
    return nonPhone || videoInputs[0];
}
