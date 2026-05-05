import * as React from "react";
import { Check, ChevronsUpDown, Building2, Search, ArrowRight } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Command,
  CommandEmpty,
  CommandGroup,
  CommandInput,
  CommandItem,
  CommandList,
} from "@/components/ui/command";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { useCrmEntities } from "@/hooks/crm/use-crm";
import { Badge } from "@/components/ui/badge";

export function GlobalClientSelector() {
  const [open, setOpen] = React.useState(false);
  const [selectedClientId, setSelectedClientId] = React.useState<string | null>(null);

  const { data: entitiesData, isLoading } = useCrmEntities();
  const entities = entitiesData?.rows ?? [];

  const selectedEntity = React.useMemo(
    () => entities.find((e) => e.id === selectedClientId),
    [entities, selectedClientId]
  );

  // Group entities by first letter for A-to-Z indexing
  const groupedEntities = React.useMemo(() => {
    const groups: Record<string, typeof entities> = {};
    const sorted = [...entities].sort((a, b) => a.entityName.localeCompare(b.entityName));
    
    for (const entity of sorted) {
      const firstLetter = entity.entityName.charAt(0).toUpperCase();
      const groupKey = /[A-Z]/.test(firstLetter) ? firstLetter : "#";
      if (!groups[groupKey]) groups[groupKey] = [];
      groups[groupKey].push(entity);
    }
    return groups;
  }, [entities]);

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger>
        <Button
          variant="outline"
          role="combobox"
          aria-expanded={open}
          className="w-[260px] justify-between rounded-xl border-border/60 bg-card/80 backdrop-blur-md transition-all hover:bg-muted dark:border-white/10 dark:bg-neutral-900/80"
        >
          <div className="flex items-center gap-2 overflow-hidden">
            <div className="flex size-6 shrink-0 items-center justify-center rounded-lg bg-indigo-500/10 text-indigo-600 dark:bg-indigo-500/20 dark:text-indigo-400">
              <Building2 className="size-3.5" />
            </div>
            <span className="truncate text-sm font-medium">
              {selectedEntity ? selectedEntity.entityName : "Select Client..."}
            </span>
          </div>
          <ChevronsUpDown className="ml-2 size-4 shrink-0 opacity-50" />
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-[380px] p-0 rounded-2xl shadow-xl dark:border-white/10" align="start">
        <Command className="rounded-2xl overflow-hidden bg-background">
          <div className="flex items-center border-b border-border/60 px-3 dark:border-white/10">
            <Search className="mr-2 size-4 shrink-0 opacity-50" />
            <CommandInput 
              placeholder="Search clients..." 
              className="flex-1 border-0 bg-transparent py-3 text-sm outline-none placeholder:text-muted-foreground disabled:cursor-not-allowed disabled:opacity-50" 
            />
          </div>
          <CommandList className="max-h-[380px] overflow-y-auto scrollbar-thin scrollbar-thumb-border/50">
            <CommandEmpty className="py-6 text-center text-sm text-muted-foreground">
              {isLoading ? "Loading clients..." : "No client found."}
            </CommandEmpty>
            
            <CommandGroup heading="Quick Filters" className="px-2 py-1 border-b border-border/40 dark:border-white/5">
              <CommandItem
                onSelect={() => {
                  setSelectedClientId(null);
                  setOpen(false);
                }}
                className="flex items-center justify-between rounded-lg px-2 py-2 text-sm cursor-pointer"
              >
                <div className="flex items-center gap-2">
                  <div className="flex size-7 items-center justify-center rounded-md bg-muted text-muted-foreground">
                    <Building2 className="size-4" />
                  </div>
                  <span className="font-medium">All Clients / Global</span>
                </div>
                {!selectedClientId && <Check className="size-4 text-indigo-600" />}
              </CommandItem>
            </CommandGroup>

            {Object.entries(groupedEntities).map(([letter, groupEntities]) => (
              <CommandGroup 
                key={letter} 
                heading={letter} 
                className="px-2 py-1 text-muted-foreground"
              >
                {groupEntities.map((entity) => (
                  <CommandItem
                    key={entity.id}
                    value={entity.entityName}
                    onSelect={() => {
                      setSelectedClientId(entity.id);
                      setOpen(false);
                    }}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg px-2 py-2 text-sm cursor-pointer transition-colors",
                      selectedClientId === entity.id && "bg-indigo-50 dark:bg-indigo-950/30"
                    )}
                  >
                    <div className="flex flex-1 items-center gap-3 overflow-hidden">
                      <div className="flex size-8 shrink-0 items-center justify-center rounded-md border border-border/50 bg-background font-semibold text-muted-foreground shadow-sm dark:border-white/10">
                        {entity.entityName.charAt(0).toUpperCase()}
                      </div>
                      <div className="flex flex-col overflow-hidden">
                        <span className="truncate font-medium text-foreground">
                          {entity.entityName}
                        </span>
                        <span className="truncate text-xs text-muted-foreground">
                          {entity.primaryEmail || entity.abn || "No primary contact"}
                        </span>
                      </div>
                    </div>
                    {entity.clientAlert && (
                      <Badge variant="destructive" className="shrink-0 text-[10px] px-1.5 py-0">Alert</Badge>
                    )}
                    {selectedClientId === entity.id && (
                      <Check className="ml-2 size-4 shrink-0 text-indigo-600" />
                    )}
                  </CommandItem>
                ))}
              </CommandGroup>
            ))}
          </CommandList>
          <div className="border-t border-border/60 bg-muted/20 p-2 dark:border-white/10">
             <Button variant="ghost" size="sm" className="w-full justify-between text-xs text-muted-foreground" onClick={() => setOpen(false)}>
               Manage all clients
               <ArrowRight className="size-3.5" />
             </Button>
          </div>
        </Command>
      </PopoverContent>
    </Popover>
  );
}
