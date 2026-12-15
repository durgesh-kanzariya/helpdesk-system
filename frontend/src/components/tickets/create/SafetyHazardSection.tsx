import React from 'react';
import { Sparkles } from 'lucide-react';
import { Badge } from '../../common/Badge';

interface SafetyHazardSectionProps {
  defaultPriority?: string;
  isSafetyHazard: boolean;
  disabled?: boolean;
  onToggleSafetyHazard: (checked: boolean) => void;
}

function getPriorityBadgeVariant(
  priority?: string
): 'default' | 'primary' | 'warning' | 'danger' {
  switch (priority) {
    case 'Critical':
      return 'danger';
    case 'High':
      return 'warning';
    case 'Medium':
      return 'primary';
    case 'Low':
    default:
      return 'default';
  }
}

export const SafetyHazardSection: React.FC<SafetyHazardSectionProps> = ({
  defaultPriority,
  isSafetyHazard,
  disabled = false,
  onToggleSafetyHazard,
}) => {
  const isEscalated =
    isSafetyHazard && (defaultPriority === 'Low' || defaultPriority === 'Medium');
  const effectivePriority = isEscalated ? 'High' : defaultPriority;

  return (
    <>
      {defaultPriority && (
        <div className="flex items-center justify-between rounded-lg bg-blue-50/70 border border-blue-200 px-4 py-2.5 text-xs text-blue-900">
          <span className="flex items-center gap-1.5 font-medium">
            <Sparkles className="w-3.5 h-3.5 text-blue-600" />
            Automated Default Priority:
          </span>
          <Badge variant={getPriorityBadgeVariant(effectivePriority)} size="sm">
            {isEscalated ? 'High (Safety Hazard)' : defaultPriority}
          </Badge>
        </div>
      )}

      <label className="flex items-start gap-2.5 rounded-lg border border-amber-200 bg-amber-50/60 p-3 text-xs text-amber-900 cursor-pointer">
        <input
          data-testid="create-ticket-safety-hazard"
          type="checkbox"
          checked={isSafetyHazard}
          onChange={(e) => onToggleSafetyHazard(e.target.checked)}
          className="mt-0.5 rounded border-amber-300 text-amber-600 focus:ring-amber-500"
          disabled={disabled}
        />
        <span>
          <strong className="font-semibold block">This is a safety hazard</strong>
          <span className="text-amber-800/90">
            e.g. water leak near electrical wiring, exposed wires, spark, or fire/slip risk
            (automatically sets at least High priority).
          </span>
        </span>
      </label>
    </>
  );
};
