import { Card, CardContent } from "@/components/ui/card";
import { AlertCircle } from "lucide-react";
import { Link } from "wouter";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-screen w-full items-center justify-center bg-background p-4">
      <Card className="w-full max-w-md">
        <CardContent className="pt-6">
          <div className="mb-4 flex items-center gap-3">
            <AlertCircle className="h-7 w-7 text-destructive" />
            <h1 className="text-2xl font-bold">404 — Page not found</h1>
          </div>
          <p className="mt-2 text-sm text-muted-foreground">
            That route isn't part of the wizard. Head back to start a deployment.
          </p>
          <Button asChild className="mt-6 w-full" data-testid="link-home">
            <Link href="/">Back to wizard</Link>
          </Button>
        </CardContent>
      </Card>
    </div>
  );
}
