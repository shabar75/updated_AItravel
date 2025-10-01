import { PieChart, Pie, Cell, ResponsiveContainer, Legend, Tooltip } from "recharts";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";

interface BudgetBreakdownProps {
  data: {
    category: string;
    amount: number;
    color: string;
  }[];
  total: number;
}

interface ExpensesReportProps {
  data: {
    category: string;
    amount: number;
    color: string;
  }[];
  total: number;
}

export function BudgetBreakdown({ data, total }: BudgetBreakdownProps) {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Travel Budget Breakdown</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="amount"
                nameKey="category"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({
                  cx,
                  cy,
                  midAngle,
                  innerRadius,
                  outerRadius,
                  value,
                  index,
                }) => {
                  const RADIAN = Math.PI / 180;
                  const radius = 25 + innerRadius + (outerRadius - innerRadius);
                  const x = cx + radius * Math.cos(-midAngle * RADIAN);
                  const y = cy + radius * Math.sin(-midAngle * RADIAN);

                  return (
                    <text
                      x={x}
                      y={y}
                      fill={data[index].color}
                      textAnchor={x > cx ? "start" : "end"}
                      dominantBaseline="central"
                    >
                      {`$${value}`}
                    </text>
                  );
                }}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => [`$${value}`, "Amount"]}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 text-center">
          <p className="text-lg font-semibold">
            Total Budget: ${total}
          </p>
          <div className="grid grid-cols-2 gap-4 mt-4">
            {data.map((item) => (
              <div
                key={item.category}
                className="flex items-center justify-between p-2 rounded-lg"
                style={{ backgroundColor: `${item.color}20` }}
              >
                <span className="font-medium">{item.category}</span>
                <span className="text-muted-foreground">
                  {((item.amount / total) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}

export function ExpensesReport({ data, total }: ExpensesReportProps) {
  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Expenses Report</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="h-[300px]">
          <ResponsiveContainer width="100%" height="100%">
            <PieChart>
              <Pie
                data={data}
                dataKey="amount"
                nameKey="category"
                cx="50%"
                cy="50%"
                outerRadius={80}
                label={({
                  cx,
                  cy,
                  midAngle,
                  innerRadius,
                  outerRadius,
                  value,
                  index,
                }) => {
                  const RADIAN = Math.PI / 180;
                  const radius = 25 + innerRadius + (outerRadius - innerRadius);
                  const x = cx + radius * Math.cos(-midAngle * RADIAN);
                  const y = cy + radius * Math.sin(-midAngle * RADIAN);

                  return (
                    <text
                      x={x}
                      y={y}
                      fill={data[index].color}
                      textAnchor={x > cx ? "start" : "end"}
                      dominantBaseline="central"
                    >
                      {`$${value}`}
                    </text>
                  );
                }}
              >
                {data.map((entry, index) => (
                  <Cell key={`cell-${index}`} fill={entry.color} />
                ))}
              </Pie>
              <Tooltip
                formatter={(value: number) => [`$${value}`, "Amount"]}
              />
              <Legend />
            </PieChart>
          </ResponsiveContainer>
        </div>
        <div className="mt-4 text-center">
          <p className="text-lg font-semibold">
            Total Expenses: ${total}
          </p>
          <div className="grid grid-cols-2 gap-4 mt-4">
            {data.map((item) => (
              <div
                key={item.category}
                className="flex items-center justify-between p-2 rounded-lg"
                style={{ backgroundColor: `${item.color}20` }}
              >
                <span className="font-medium">{item.category}</span>
                <span className="text-muted-foreground">
                  {((item.amount / total) * 100).toFixed(1)}%
                </span>
              </div>
            ))}
          </div>
        </div>
      </CardContent>
    </Card>
  );
}