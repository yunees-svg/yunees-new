import { Component, HostBinding, Input, OnInit, OnDestroy, ChangeDetectorRef, forwardRef } from '@angular/core';
import { NavigationEnd, Router, RouterModule } from '@angular/router';
import { animate, state, style, transition, trigger } from '@angular/animations';
import { Subscription } from 'rxjs';
import { filter } from 'rxjs/operators';
import { CommonModule } from '@angular/common';
import { RippleModule } from 'primeng/ripple';
import { MenuItem } from 'primeng/api';
import { LayoutService } from '../service/layout.service';

@Component({
    selector: '[app-menuitem]',
    standalone: true,
    // FIX: AppMenuitem must import itself to allow recursive usage in the template
    imports: [CommonModule, RouterModule, RippleModule, forwardRef(() => AppMenuitem)], 
    template: `
        <ng-container>
            <div *ngIf="root && item.visible !== false" class="layout-menuitem-root-text">{{ item.label }}</div>

            <a *ngIf="(!item.routerLink || item.items) && item.visible !== false"
               [attr.href]="item.url"
               (click)="itemClick($event)"
               [ngClass]="item.styleClass"
               [attr.target]="item.target"
               tabindex="0"
               pRipple>
                <i [ngClass]="item.icon" class="layout-menuitem-icon"></i>
                <span class="layout-menuitem-text">{{ item.label }}</span>
                <i class="pi pi-fw pi-angle-down layout-submenu-toggler" *ngIf="item.items"></i>
            </a>

            <a *ngIf="item.routerLink && !item.items && item.visible !== false"
               (click)="itemClick($event)"
               [ngClass]="item.styleClass"
               [routerLink]="item.routerLink"
               routerLinkActive="active-route"
               [routerLinkActiveOptions]="item.routerLinkActiveOptions || { paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored' }"
               [attr.target]="item.target"
               tabindex="0"
               pRipple>
                <i [ngClass]="item.icon" class="layout-menuitem-icon"></i>
                <span class="layout-menuitem-text">{{ item.label }}</span>
            </a>

            <ul *ngIf="item.items && item.visible !== false" [@children]="submenuAnimation">
                <ng-template ngFor let-child let-i="index" [ngForOf]="item.items">
                    <li app-menuitem
                        [item]="child"
                        [index]="i"
                        [parentKey]="key"
                        [class]="child['badgeClass']">
                    </li>
                </ng-template>
            </ul>
        </ng-container>
    `,
    animations: [
        trigger('children', [
            state('collapsed', style({ height: '0' })),
            state('expanded', style({ height: '*' })),
            transition('collapsed <=> expanded', animate('400ms cubic-bezier(0.86, 0, 0.07, 1)'))
        ])
    ]
})
export class AppMenuitem implements OnInit, OnDestroy {

    @Input() item!: MenuItem;
    @Input() index!: number;
    @Input() @HostBinding('class.layout-root-menuitem') root!: boolean;
    @Input() parentKey!: string;

    active = false;
    key: string = '';
    private subscriptions = new Subscription();

    constructor(
        public router: Router,
        private layoutService: LayoutService,
        private cd: ChangeDetectorRef
    ) {}

    ngOnInit() {
        this.key = this.parentKey ? this.parentKey + '-' + this.index : String(this.index);

        // Subscribing to state changes
        this.subscriptions.add(
            this.layoutService.menuSource$.subscribe((value) => {
                if (value.routeEvent) {
                    this.active = value.key === this.key || value.key.startsWith(this.key + '-');
                } else {
                    if (value.key !== this.key && !value.key.startsWith(this.key + '-')) {
                        this.active = false;
                    }
                }
                this.cd.markForCheck(); // Ensure UI updates
            })
        );

        this.subscriptions.add(
            this.layoutService.resetSource$.subscribe(() => {
                this.active = false;
                this.cd.markForCheck();
            })
        );

        if (this.item.routerLink) {
            this.updateActiveStateFromRoute();
        }

        this.subscriptions.add(
            this.router.events.pipe(filter((event) => event instanceof NavigationEnd)).subscribe(() => {
                if (this.item.routerLink) {
                    this.updateActiveStateFromRoute();
                }
            })
        );
    }

    updateActiveStateFromRoute() {
        // Fix: Use routerLink properly to check active state
        const activeRoute = this.router.isActive(this.item.routerLink, {
            paths: 'exact', queryParams: 'ignored', matrixParams: 'ignored', fragment: 'ignored'
        });

        if (activeRoute) {
            this.layoutService.onMenuStateChange({ key: this.key, routeEvent: true });
        }
    }

    itemClick(event: Event) {
        if (this.item.disabled) {
            event.preventDefault();
            return;
        }

        if (this.item.command) {
            this.item.command({ originalEvent: event, item: this.item });
        }

        if (this.item.items) {
            this.active = !this.active;
        }

        this.layoutService.onMenuStateChange({ key: this.key });
    }

    get submenuAnimation() {
        return this.root ? 'expanded' : this.active ? 'expanded' : 'collapsed';
    }

    @HostBinding('class.active-menuitem')
    get activeClass() {
        return this.active && !this.root;
    }

    ngOnDestroy() {
        this.subscriptions.unsubscribe();
    }
}