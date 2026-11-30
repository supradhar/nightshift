import type { DayPlanItem } from "@/lib/nightshift/intelligence/weekly-planner";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export function WeeklyPlannerPanel({ plan }: { plan: DayPlanItem[] }) {
  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
      {plan.map((item) => (
        <Card key={item.day}>
          <CardHeader>
            <div className="flex items-center justify-between gap-2">
              <CardTitle className="text-base">{item.day}</CardTitle>
              <Badge variant="outline">{item.owner}</Badge>
            </div>
            <CardDescription>{item.theme}</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="list-disc space-y-1.5 pl-4 text-xs text-muted-foreground">
              {item.tasks.map((task, idx) => (
                <li key={idx}>{task}</li>
              ))}
            </ul>
          </CardContent>
        </Card>
      ))}
    </div>
  );
}
