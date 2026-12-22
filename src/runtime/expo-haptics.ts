export enum ImpactFeedbackStyle {
  Light = 'light',
  Medium = 'medium',
  Heavy = 'heavy',
  Rigid = 'rigid',
  Soft = 'soft',
}

export enum NotificationFeedbackType {
  Success = 'success',
  Warning = 'warning',
  Error = 'error',
}

function pulse(pattern: number | number[]) {
  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate(pattern);
    } catch {
      // Ignore browser vibration restrictions
    }
  }
}

export async function impactAsync(style: ImpactFeedbackStyle = ImpactFeedbackStyle.Medium): Promise<void> {
  if (style === ImpactFeedbackStyle.Heavy) {
    pulse(65);
  } else if (style === ImpactFeedbackStyle.Light) {
    pulse(18);
  } else {
    pulse(35);
  }
}

export async function notificationAsync(type: NotificationFeedbackType = NotificationFeedbackType.Success): Promise<void> {
  if (type === NotificationFeedbackType.Error) {
    pulse([40, 40, 80]);
  } else if (type === NotificationFeedbackType.Warning) {
    pulse([50, 60, 50]);
  } else {
    pulse([25, 30, 45]);
  }
}

export async function selectionAsync(): Promise<void> {
  pulse(12);
}
